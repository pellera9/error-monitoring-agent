"""
LLM-powered severity analysis for error clusters.
Determines severity, root cause, and suggested actions.
"""
import os
import logging
from typing import List, Dict, Any, Optional

from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


class ErrorAnalysis(BaseModel):
    """LLM output for error analysis."""
    severity: str = Field(description="Severity level: S1 (Critical), S2 (High), S3 (Medium), S4 (Low)")
    root_cause: str = Field(description="Brief explanation of the likely root cause")
    impact: str = Field(description="Description of the impact on users/system")
    suggested_action: str = Field(description="Recommended next steps to resolve")
    reasoning: str = Field(description="Explanation of how severity was determined")


class ErrorAnalyzer:
    """
    Analyzes error clusters to determine severity and provide context.
    
    Severity Levels:
    - S1 (Critical): Complete service outage, data loss, security breach
    - S2 (High): Major feature broken, significant user impact
    - S3 (Medium): Feature degraded, limited user impact
    - S4 (Low): Minor issue, no immediate action required
    """
    
    def __init__(self):
        self.last_reasoning: Optional[str] = None
        self._init_llm()
    
    def _init_llm(self):
        """Initialize the LLM client."""
        if os.getenv("ANTHROPIC_API_KEY"):
            from langchain_anthropic import ChatAnthropic
            self.llm = ChatAnthropic(model="claude-sonnet-4-20250514", temperature=0)
            self.provider = "anthropic"
        elif os.getenv("OPENAI_API_KEY"):
            from langchain_openai import ChatOpenAI
            self.llm = ChatOpenAI(model="gpt-4o", temperature=0)
            self.provider = "openai"
        else:
            self.llm = None
            self.provider = None
            logger.warning("No LLM API key configured - analysis will use fallback logic")
    
    async def analyze_errors(
        self, 
        clusters: List[Dict[str, Any]], 
        context_results: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        """
        Analyze each error cluster with context to determine severity.
        
        Args:
            clusters: List of error clusters from clustering step
            context_results: Context search results from Airweave
            
        Returns:
            List of analysis results per cluster
        """
        analyses = []
        all_reasoning = []
        
        # Build context lookup
        context_map = {
            r.get("cluster_signature", ""): r.get("context", {})
            for r in context_results
        }
        
        for cluster in clusters:
            signature = cluster.get("signature", "")
            context = context_map.get(signature, {})
            
            if self.llm:
                try:
                    analysis = await self._llm_analyze(cluster, context)
                except Exception as e:
                    logger.error(f"LLM analysis failed: {e}", exc_info=True)
                    analysis = self._fallback_analysis(cluster, context)
            else:
                analysis = self._fallback_analysis(cluster, context)
            
            analyses.append(analysis)
            if analysis.get("reasoning"):
                all_reasoning.append(f"[{signature[:50]}]: {analysis['reasoning']}")
        
        self.last_reasoning = "\n\n".join(all_reasoning)
        return analyses
    
    async def _llm_analyze(
        self, 
        cluster: Dict[str, Any], 
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Use LLM to analyze the error cluster."""
        from langchain_core.prompts import ChatPromptTemplate
        from langchain_core.output_parsers import JsonOutputParser
        
        parser = JsonOutputParser(pydantic_object=ErrorAnalysis)
        
        # Build context string
        context_parts = []
        
        if context.get("code_snippets"):
            context_parts.append("**Related Code:**")
            for snippet in context["code_snippets"][:2]:
                context_parts.append(f"- {snippet.get('title', 'Code')}: {snippet.get('content', '')[:300]}")
        
        if context.get("related_tickets"):
            context_parts.append("\n**Related Tickets:**")
            for ticket in context["related_tickets"][:2]:
                context_parts.append(f"- {ticket.get('title', 'Ticket')}: {ticket.get('content', '')[:200]}")
        
        context_str = "\n".join(context_parts) if context_parts else "No additional context available."
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", """You are analyzing production errors to determine severity and impact.

Severity Guidelines (be conservative - most errors should be S3 or S4):
- **S1 (Critical)**: Complete service outage, data loss/corruption, security breach, ALL users affected
- **S2 (High)**: Major feature broken, significant user impact (>10% users), potential data issues
- **S3 (Medium)**: Feature degraded, limited user impact (<10% users), workaround available
- **S4 (Low)**: Minor issue, cosmetic, no immediate action required, single user affected

Consider:
- Number of organizations affected
- Whether there are existing tickets (might be known issue)
- Error frequency and pattern
- Whether it's a new error or regression

{format_instructions}"""),
            ("user", """Analyze this error cluster:

**Signature:** {signature}

**Error Count:** {error_count}
**Organizations Affected:** {orgs}

**Sample Error:**
{sample_message}

**Context:**
{context}

Determine severity, root cause, impact, and suggested action.""")
        ])
        
        chain = prompt | self.llm | parser
        
        result = await chain.ainvoke({
            "format_instructions": parser.get_format_instructions(),
            "signature": cluster.get("signature", "Unknown"),
            "error_count": cluster.get("error_count", 1),
            "orgs": ", ".join(cluster.get("affected_orgs", ["Unknown"])),
            "sample_message": cluster.get("sample_message", "")[:500],
            "context": context_str,
        })
        
        analysis = ErrorAnalysis(**result)
        
        logger.info(f"Analysis for '{cluster.get('signature', '')[:50]}': {analysis.severity}")
        
        return {
            "signature": cluster.get("signature", ""),
            "severity": analysis.severity,
            "root_cause": analysis.root_cause,
            "impact": analysis.impact,
            "suggested_action": analysis.suggested_action,
            "reasoning": analysis.reasoning,
            "error_count": cluster.get("error_count", 1),
            "affected_orgs": cluster.get("affected_orgs", []),
        }
    
    def _fallback_analysis(
        self, 
        cluster: Dict[str, Any], 
        context: Dict[str, Any]
    ) -> Dict[str, Any]:
        """Fallback analysis without LLM."""
        signature = cluster.get("signature", "").lower()
        error_count = cluster.get("error_count", 1)
        affected_orgs = cluster.get("affected_orgs", [])
        
        # Determine severity based on heuristics
        if any(word in signature for word in ["500", "502", "503", "outage", "down"]):
            severity = "S2"
            root_cause = "Server error indicating service degradation"
        elif any(word in signature for word in ["401", "403", "auth", "unauthorized"]):
            severity = "S3"
            root_cause = "Authentication or authorization failure"
        elif any(word in signature for word in ["429", "rate limit", "throttl"]):
            severity = "S3"
            root_cause = "Rate limiting from external service"
        elif any(word in signature for word in ["timeout", "connection"]):
            severity = "S3" if error_count > 5 else "S4"
            root_cause = "Network or connection issues"
        else:
            severity = "S4"
            root_cause = "Unknown error - requires investigation"
        
        # Bump severity if many orgs affected
        if len(affected_orgs) > 3 and severity in ["S3", "S4"]:
            severity = "S2" if severity == "S3" else "S3"
        
        return {
            "signature": cluster.get("signature", ""),
            "severity": severity,
            "root_cause": root_cause,
            "impact": f"Affecting {len(affected_orgs)} organization(s): {', '.join(affected_orgs[:3])}",
            "suggested_action": "Investigate error logs and implement appropriate fix",
            "reasoning": f"Fallback analysis based on error patterns. Error count: {error_count}, Orgs: {len(affected_orgs)}",
            "error_count": error_count,
            "affected_orgs": affected_orgs,
        }
