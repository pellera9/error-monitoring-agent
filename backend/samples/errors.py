"""
Sample error data for demonstrating the error monitoring pipeline.
"""
from typing import List, Dict, Any
from datetime import datetime, timedelta
import random

# Sample error scenarios that demonstrate different clustering/analysis behaviors
SAMPLE_ERRORS: List[Dict[str, Any]] = [
    # Rate limiting errors (should cluster together)
    {
        "id": "err-001",
        "timestamp": "2024-01-15T10:23:45Z",
        "level": "ERROR",
        "message": "HTTP 429 Too Many Requests: Rate limit exceeded when downloading file report_q4.pdf from external storage",
        "module": "sync_worker",
        "function": "download_file",
        "container": "sync-worker",
        "org_id": "org-acme-corp",
        "org_name": "Acme Corporation",
    },
    {
        "id": "err-002",
        "timestamp": "2024-01-15T10:24:12Z",
        "level": "ERROR",
        "message": "HTTP 429 Too Many Requests: Rate limit exceeded when downloading file invoice_2024.xlsx from external storage",
        "module": "sync_worker",
        "function": "download_file",
        "container": "sync-worker",
        "org_id": "org-techstart",
        "org_name": "TechStart Inc",
    },
    {
        "id": "err-003",
        "timestamp": "2024-01-15T10:24:33Z",
        "level": "ERROR",
        "message": "HTTP 429: API rate limit hit while fetching document metadata from Google Drive",
        "module": "sync_worker",
        "function": "fetch_metadata",
        "container": "sync-worker",
        "org_id": "org-acme-corp",
        "org_name": "Acme Corporation",
    },
    
    # Database connection errors (should cluster together)
    {
        "id": "err-004",
        "timestamp": "2024-01-15T10:25:01Z",
        "level": "ERROR",
        "message": "Database connection timeout after 30s: could not connect to PostgreSQL server at db.internal:5432",
        "module": "backend_api",
        "function": "get_user_data",
        "container": "backend",
        "org_id": "org-globex",
        "org_name": "Globex Systems",
    },
    {
        "id": "err-005",
        "timestamp": "2024-01-15T10:25:15Z",
        "level": "ERROR",
        "message": "Connection refused: PostgreSQL connection pool exhausted, max connections (100) reached",
        "module": "backend_api",
        "function": "save_sync_state",
        "container": "backend",
        "org_id": "org-techstart",
        "org_name": "TechStart Inc",
    },
    
    # Authentication failures (different from above)
    {
        "id": "err-006",
        "timestamp": "2024-01-15T10:26:00Z",
        "level": "ERROR",
        "message": "HTTP 401 Unauthorized: OAuth token expired for user integration, refresh token also invalid",
        "module": "integrations",
        "function": "refresh_oauth_token",
        "container": "sync-worker",
        "org_id": "org-acme-corp",
        "org_name": "Acme Corporation",
    },
    
    # File processing errors
    {
        "id": "err-007",
        "timestamp": "2024-01-15T10:27:30Z",
        "level": "ERROR",
        "message": "ValueError: Unable to parse PDF file - corrupted or password protected: annual_report_2023.pdf",
        "module": "file_processor",
        "function": "extract_text",
        "container": "sync-worker",
        "org_id": "org-globex",
        "org_name": "Globex Systems",
    },
]

# Additional errors for variety
EXTENDED_ERRORS: List[Dict[str, Any]] = [
    {
        "id": "err-008",
        "timestamp": "2024-01-15T10:28:00Z",
        "level": "ERROR",
        "message": "HTTP 502 Bad Gateway: Upstream service returned invalid response when syncing Slack channels",
        "module": "slack_connector",
        "function": "sync_channels",
        "container": "sync-worker",
        "org_id": "org-techstart",
        "org_name": "TechStart Inc",
    },
    {
        "id": "err-009",
        "timestamp": "2024-01-15T10:28:30Z",
        "level": "WARNING",
        "message": "Retry attempt 3/5: HTTP 503 Service Unavailable from Notion API",
        "module": "notion_connector",
        "function": "fetch_pages",
        "container": "sync-worker",
        "org_id": "org-acme-corp",
        "org_name": "Acme Corporation",
    },
    {
        "id": "err-010",
        "timestamp": "2024-01-15T10:29:00Z",
        "level": "ERROR",
        "message": "Memory limit exceeded during batch processing: killed by OOM killer while processing 50000 documents",
        "module": "batch_processor",
        "function": "process_batch",
        "container": "sync-worker",
        "org_id": "org-enterprise",
        "org_name": "Enterprise Solutions Ltd",
    },
]


def get_sample_errors(count: int = 7, include_extended: bool = False) -> List[Dict[str, Any]]:
    """
    Get sample errors for the demo.
    
    Args:
        count: Number of errors to return
        include_extended: Whether to include extended error set
        
    Returns:
        List of error dictionaries
    """
    all_errors = SAMPLE_ERRORS.copy()
    if include_extended:
        all_errors.extend(EXTENDED_ERRORS)
    
    # Update timestamps to be recent
    now = datetime.utcnow()
    for i, error in enumerate(all_errors):
        error = error.copy()
        error["timestamp"] = (now - timedelta(minutes=random.randint(1, 30))).isoformat() + "Z"
        all_errors[i] = error
    
    return all_errors[:count]
