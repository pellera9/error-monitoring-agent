"""
Airweave-powered context search for error enrichment.
Searches for related code, tickets, and documentation.
"""
import os
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)


class ContextSearcher:
    """
    Searches for context related to errors using Airweave.
    
    Finds:
    - Related code from GitHub
    - Similar tickets from Linear
    - Relevant documentation
    """
    
    def __init__(self):
        self._init_airweave()
    
    def _init_airweave(self):
        """Initialize the Airweave client."""
        api_key = os.getenv("AIRWEAVE_API_KEY")
        api_url = os.getenv("AIRWEAVE_API_URL", "https://api.airweave.ai")
        self.collection_id = os.getenv("AIRWEAVE_COLLECTION_ID")
        
        if api_key and self.collection_id:
            try:
                from airweave import AirweaveSDK
                self.client = AirweaveSDK(
                    api_key=api_key,
                    base_url=api_url
                )
                self.configured = True
                logger.info("Airweave client initialized")
            except Exception as e:
                logger.warning(f"Failed to initialize Airweave: {e}")
                self.client = None
                self.configured = False
        else:
            self.client = None
            self.configured = False
            logger.warning("Airweave not configured - using mock search results")
    
    async def search_context(self, clusters: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        """
        Search for context related to each error cluster.
        
        Args:
            clusters: List of error clusters from clustering step
            
        Returns:
            List of context results per cluster
        """
        results = []
        
        for cluster in clusters:
            signature = cluster.get("signature", "")
            sample_message = cluster.get("sample_message", "")
            
            # Build search query
            query = f"{signature} {sample_message}"[:500]
            
            if self.configured and self.client:
                context = await self._airweave_search(query, cluster)
            else:
                context = self._mock_search(cluster)
            
            results.append({
                "cluster_signature": signature,
                "context": context
            })
        
        return results
    
    async def _airweave_search(self, query: str, cluster: Dict[str, Any]) -> Dict[str, Any]:
        """Search Airweave for relevant context."""
        try:
            # Search for code context
            code_results = await self._search_source(query, source_filter="github")
            
            # Search for related tickets
            ticket_results = await self._search_source(query, source_filter="linear")
            
            # Search documentation
            doc_results = await self._search_source(query, source_filter=None, limit=3)
            
            return {
                "code_snippets": code_results,
                "related_tickets": ticket_results,
                "documentation": doc_results,
                "search_query": query[:100],
            }
            
        except Exception as e:
            logger.error(f"Airweave search failed: {e}", exc_info=True)
            return self._mock_search(cluster)
    
    async def _search_source(
        self, 
        query: str, 
        source_filter: Optional[str] = None,
        limit: int = 5
    ) -> List[Dict[str, Any]]:
        """Search a specific source in Airweave."""
        try:
            # Use the Airweave search API
            search_params = {
                "query": query,
                "limit": limit,
            }
            
            if source_filter:
                search_params["source_name"] = source_filter
            
            response = await self.client.search.search(
                collection_id=self.collection_id,
                **search_params
            )
            
            results = []
            for item in response.results[:limit]:
                results.append({
                    "title": getattr(item, 'title', 'Untitled'),
                    "content": getattr(item, 'content', '')[:500],
                    "source": getattr(item, 'source_name', 'unknown'),
                    "url": getattr(item, 'url', None),
                    "score": getattr(item, 'score', 0),
                })
            
            return results
            
        except Exception as e:
            logger.error(f"Search failed for source {source_filter}: {e}")
            return []
    
    def _mock_search(self, cluster: Dict[str, Any]) -> Dict[str, Any]:
        """Return mock search results for demo without Airweave configured."""
        signature = cluster.get("signature", "Unknown error")
        modules = cluster.get("modules", ["unknown"])
        
        # Generate realistic mock results based on the error
        mock_code = []
        mock_tickets = []
        mock_docs = []
        
        if "429" in signature or "rate limit" in signature.lower():
            mock_code = [
                {
                    "title": "sync_worker/download.py",
                    "content": """async def download_file(url: str, retry_count: int = 3):
    \"\"\"Download file with exponential backoff for rate limits.\"\"\"
    for attempt in range(retry_count):
        try:
            response = await client.get(url)
            if response.status_code == 429:
                wait_time = 2 ** attempt
                logger.warning(f"Rate limited, waiting {wait_time}s")
                await asyncio.sleep(wait_time)
                continue
            return response.content
        except Exception as e:
            logger.error(f"Download failed: {e}")
    raise DownloadError("Max retries exceeded")""",
                    "source": "github",
                    "url": "https://github.com/org/repo/blob/main/sync_worker/download.py",
                    "score": 0.92,
                }
            ]
            mock_tickets = [
                {
                    "title": "[S3] Rate limiting issues with Google Drive API",
                    "content": "We're seeing intermittent 429 errors when syncing large workspaces. Need to implement better backoff strategy.",
                    "source": "linear",
                    "url": "https://linear.app/team/issue/ENG-1234",
                    "score": 0.85,
                }
            ]
        elif "database" in signature.lower() or "connection" in signature.lower():
            mock_code = [
                {
                    "title": "backend/db/session.py",
                    "content": """from sqlalchemy import create_engine
from sqlalchemy.pool import QueuePool

engine = create_engine(
    DATABASE_URL,
    poolclass=QueuePool,
    pool_size=20,
    max_overflow=10,
    pool_timeout=30,
    pool_pre_ping=True,  # Enable connection health checks
)""",
                    "source": "github",
                    "url": "https://github.com/org/repo/blob/main/backend/db/session.py",
                    "score": 0.88,
                }
            ]
            mock_tickets = [
                {
                    "title": "[S2] Database connection pool exhaustion under load",
                    "content": "Production DB hitting max connections during peak hours. Consider increasing pool size or optimizing queries.",
                    "source": "linear",
                    "url": "https://linear.app/team/issue/ENG-987",
                    "score": 0.82,
                }
            ]
        elif "401" in signature or "auth" in signature.lower() or "oauth" in signature.lower():
            mock_code = [
                {
                    "title": "integrations/oauth.py",
                    "content": """async def refresh_token(integration_id: str) -> str:
    \"\"\"Refresh OAuth token for an integration.\"\"\"
    integration = await get_integration(integration_id)
    if not integration.refresh_token:
        raise AuthError("No refresh token available")
    
    response = await oauth_client.refresh(
        refresh_token=integration.refresh_token,
        client_id=settings.OAUTH_CLIENT_ID,
    )
    return response.access_token""",
                    "source": "github",
                    "url": "https://github.com/org/repo/blob/main/integrations/oauth.py",
                    "score": 0.90,
                }
            ]
        else:
            # Generic mock results
            mock_code = [
                {
                    "title": f"{modules[0]}/handler.py",
                    "content": f"# Error handling code for {modules[0]}\n# This is mock data for demo purposes",
                    "source": "github",
                    "url": f"https://github.com/org/repo/blob/main/{modules[0]}/handler.py",
                    "score": 0.75,
                }
            ]
        
        # Add some documentation
        mock_docs = [
            {
                "title": "Error Handling Best Practices",
                "content": "When encountering errors, ensure proper logging and implement appropriate retry strategies with exponential backoff.",
                "source": "notion",
                "url": "https://notion.so/docs/error-handling",
                "score": 0.70,
            }
        ]
        
        return {
            "code_snippets": mock_code,
            "related_tickets": mock_tickets,
            "documentation": mock_docs,
            "search_query": signature[:100],
            "is_mock": True,
        }
