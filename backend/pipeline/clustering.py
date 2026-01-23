"""
LLM-powered semantic clustering of errors.
Groups similar errors together to reduce noise.
"""
import os
import logging
from typing import List, Dict, Any, Optional

from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)


class ClusterGroup(BaseModel):
    """LLM output for grouping similar errors."""
    groups: List[List[int]] = Field(description="List of groups, where each group contains indices of similar errors")
    reasoning: str = Field(description="Brief explanation of the clustering logic")


class ClusterSummary(BaseModel):
    """LLM-generated summary for a merged error cluster."""
    signature: str = Field(description="Natural language signature (50-150 chars) explaining what's happening")
    description: str = Field(description="Technical description with context about the error pattern")


class ErrorClusterer:
    """
    Semantically clusters similar errors using LLM.
    
    This reduces alert noise by grouping errors like:
    - "HTTP 429 downloading file A" + "HTTP 429 downloading file B" 
      → "Rate limiting errors during file downloads"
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
            logger.warning("No LLM API key configured - clustering will use fallback logic")
    
    async def cluster_errors(self, errors: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Cluster similar errors together using LLM semantic analysis.
        
        Args:
            errors: List of raw error dictionaries
            
        Returns:
            List of clustered error groups with signatures
        """
        if not errors:
            return []
        
        if len(errors) == 1:
            # Single error, no clustering needed
            cluster = self._create_cluster([errors[0]])
            self.last_reasoning = "Single error - no clustering needed"
            return [cluster]
        
        if self.llm is None:
            # Fallback: group by module + error type
            return self._fallback_clustering(errors)
        
        try:
            # Use LLM for semantic clustering
            clusters = await self._llm_cluster(errors)
            return clusters
        except Exception as e:
            logger.error(f"LLM clustering failed: {e}", exc_info=True)
            return self._fallback_clustering(errors)
    
    async def _llm_cluster(self, errors: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Use LLM to semantically cluster errors."""
        from langchain_core.prompts import ChatPromptTemplate
        from langchain_core.output_parsers import JsonOutputParser
        
        # Build error descriptions for the LLM
        error_descriptions = []
        for idx, error in enumerate(errors):
            error_descriptions.append(
                f"{idx}. [{error.get('level', 'ERROR')}] {error.get('module', 'unknown')}.{error.get('function', 'unknown')}\n"
                f"   Message: {error.get('message', '')[:200]}\n"
                f"   Org: {error.get('org_name', 'Unknown')}"
            )
        
        error_list = "\n\n".join(error_descriptions)
        
        # Clustering prompt
        parser = JsonOutputParser(pydantic_object=ClusterGroup)
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", """You are clustering error logs to group semantically similar errors together.

Errors should be GROUPED if they represent the same underlying issue, even if specific details differ.

Examples of errors that SHOULD be grouped:
- "HTTP 429 downloading file report.pdf" + "HTTP 429 downloading file invoice.xlsx" → Same issue (rate limiting)
- "Timeout in process_batch" + "Timeout in batch_processor" → Same issue (timeout in batch processing)
- "ConnectionError to database" + "DB connection failed" → Same issue (database connection)

Examples of errors that should NOT be grouped:
- "HTTP 429 rate limit" + "HTTP 500 internal error" → Different HTTP errors
- "Timeout in sync" + "ValueError in sync" → Different error types

{format_instructions}"""),
            ("user", """Group these errors:

{error_list}

Return groups as lists of indices. Each group contains errors that are semantically the same.
Example: {{"groups": [[0, 1, 3], [2], [4, 5]], "reasoning": "..."}}""")
        ])
        
        chain = prompt | self.llm | parser
        
        result = await chain.ainvoke({
            "format_instructions": parser.get_format_instructions(),
            "error_list": error_list,
        })
        
        cluster_result = ClusterGroup(**result)
        self.last_reasoning = cluster_result.reasoning
        
        logger.info(f"LLM clustering: {len(errors)} errors → {len(cluster_result.groups)} groups")
        logger.info(f"Reasoning: {cluster_result.reasoning}")
        
        # Build clusters from groups
        clusters = []
        for group in cluster_result.groups:
            if not group:
                continue
            
            group_errors = [errors[i] for i in group if i < len(errors)]
            if not group_errors:
                continue
            
            # Generate signature for the cluster
            if len(group_errors) > 1:
                signature = await self._generate_signature(group_errors)
            else:
                signature = self._extract_signature(group_errors[0])
            
            cluster = self._create_cluster(group_errors, signature)
            clusters.append(cluster)
        
        return clusters
    
    async def _generate_signature(self, errors: List[Dict[str, Any]]) -> str:
        """Generate a natural language signature for a cluster of errors."""
        from langchain_core.prompts import ChatPromptTemplate
        from langchain_core.output_parsers import JsonOutputParser
        
        parser = JsonOutputParser(pydantic_object=ClusterSummary)
        
        error_summaries = []
        for error in errors[:5]:  # Limit to 5 for context window
            error_summaries.append(f"- {error.get('message', '')[:150]}")
        
        prompt = ChatPromptTemplate.from_messages([
            ("system", """Create a natural language signature for this cluster of similar errors.

The signature should:
- Be 50-150 characters
- Clearly describe what's happening
- Be useful for matching against existing tickets
- Focus on the root cause, not specific variable data

Good examples:
- "Rate limiting errors (HTTP 429) during file downloads from external storage"
- "Database connection timeouts in sync worker batch processing"
- "OAuth token refresh failures for user integrations"

{format_instructions}"""),
            ("user", """Create a signature for these errors:

{errors}""")
        ])
        
        chain = prompt | self.llm | parser
        
        try:
            result = await chain.ainvoke({
                "format_instructions": parser.get_format_instructions(),
                "errors": "\n".join(error_summaries),
            })
            summary = ClusterSummary(**result)
            return summary.signature
        except Exception as e:
            logger.error(f"Failed to generate signature: {e}")
            return self._extract_signature(errors[0])
    
    def _extract_signature(self, error: Dict[str, Any]) -> str:
        """Extract a simple signature from a single error."""
        message = error.get("message", "Unknown error")
        module = error.get("module", "unknown")
        
        # Extract error type from message
        if "HTTP" in message:
            # Extract HTTP code
            import re
            match = re.search(r'HTTP (\d{3})', message)
            if match:
                return f"HTTP {match.group(1)} error in {module}"
        
        if "timeout" in message.lower():
            return f"Timeout error in {module}"
        
        if "connection" in message.lower():
            return f"Connection error in {module}"
        
        # Fallback: first 80 chars of message
        return message[:80]
    
    def _create_cluster(self, errors: List[Dict[str, Any]], signature: Optional[str] = None) -> Dict[str, Any]:
        """Create a cluster dictionary from a list of errors."""
        if signature is None:
            signature = self._extract_signature(errors[0])
        
        return {
            "signature": signature,
            "error_count": len(errors),
            "errors": errors,
            "affected_orgs": list(set(e.get("org_name", "Unknown") for e in errors)),
            "modules": list(set(e.get("module", "unknown") for e in errors)),
            "sample_message": errors[0].get("message", "")[:200],
        }
    
    def _fallback_clustering(self, errors: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """Fallback clustering by module + error type."""
        from collections import defaultdict
        
        groups = defaultdict(list)
        
        for error in errors:
            # Group by module and first word of error (e.g., "HTTP", "Timeout", etc.)
            module = error.get("module", "unknown")
            message = error.get("message", "")
            error_type = message.split()[0] if message else "Unknown"
            
            key = f"{module}:{error_type}"
            groups[key].append(error)
        
        clusters = []
        for key, group_errors in groups.items():
            cluster = self._create_cluster(group_errors)
            clusters.append(cluster)
        
        self.last_reasoning = f"Fallback clustering by module + error type: {len(errors)} errors → {len(clusters)} clusters"
        return clusters
