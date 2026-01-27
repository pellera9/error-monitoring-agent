"""
Sample error data for demonstrating the error monitoring pipeline.
These are designed to look like real production errors from a SaaS data sync platform.
"""
from typing import List, Dict, Any
from datetime import datetime, timedelta
import random

# Sample error scenarios that demonstrate different clustering/analysis behaviors
SAMPLE_ERRORS: List[Dict[str, Any]] = [
    # Rate limiting cluster (3 related errors)
    {
        "id": "err-7f3a2b1c",
        "timestamp": "2024-01-15T10:23:45.123Z",
        "level": "ERROR",
        "message": "googleapiclient.errors.HttpError: <HttpError 429 when requesting https://www.googleapis.com/drive/v3/files/1xK7mN...?alt=media returned \"Rate Limit Exceeded\". Details: \"User Rate Limit Exceeded. Rate of requests for user exceed configured project quota.\">",
        "module": "connectors.google_drive",
        "function": "download_file",
        "line": 142,
        "container": "sync-worker-7d9f8b6c4-xk2pq",
        "trace_id": "4f7a8b2c-1d3e-4f5a-6b7c-8d9e0f1a2b3c",
        "org_id": "org_2kL9mNpQrS",
        "org_name": "Acme Corporation",
    },
    {
        "id": "err-8a4b3c2d",
        "timestamp": "2024-01-15T10:24:12.456Z",
        "level": "ERROR",
        "message": "googleapiclient.errors.HttpError: <HttpError 429 when requesting https://www.googleapis.com/drive/v3/files?q=...&pageToken=... returned \"Rate Limit Exceeded\">",
        "module": "connectors.google_drive",
        "function": "list_files",
        "line": 87,
        "container": "sync-worker-7d9f8b6c4-xk2pq",
        "trace_id": "5a8b9c3d-2e4f-5a6b-7c8d-9e0f1a2b3c4d",
        "org_id": "org_8xY7zWvUtR",
        "org_name": "TechStart Inc",
    },
    {
        "id": "err-9b5c4d3e",
        "timestamp": "2024-01-15T10:24:33.789Z",
        "level": "ERROR",
        "message": "httpx.HTTPStatusError: Client error '429 Too Many Requests' for url 'https://api.dropboxapi.com/2/files/list_folder'",
        "module": "connectors.dropbox",
        "function": "fetch_folder_contents",
        "line": 203,
        "container": "sync-worker-7d9f8b6c4-m3n4o",
        "trace_id": "6b9c0d4e-3f5a-6b7c-8d9e-0f1a2b3c4d5e",
        "org_id": "org_2kL9mNpQrS",
        "org_name": "Acme Corporation",
    },
    
    # Database connection cluster (2 related errors)
    {
        "id": "err-0c6d5e4f",
        "timestamp": "2024-01-15T10:25:01.234Z",
        "level": "ERROR",
        "message": "sqlalchemy.exc.OperationalError: (psycopg2.OperationalError) connection to server at \"prod-db.internal\" (10.0.1.42), port 5432 failed: timeout expired",
        "module": "api.routes.sync",
        "function": "get_sync_status",
        "line": 78,
        "container": "api-server-5c8d7e6f-2b3c4",
        "trace_id": "7c0d1e5f-4a6b-7c8d-9e0f-1a2b3c4d5e6f",
        "org_id": "org_4pQ3rStUvW",
        "org_name": "Globex Systems",
    },
    {
        "id": "err-1d7e6f5a",
        "timestamp": "2024-01-15T10:25:15.567Z",
        "level": "ERROR",
        "message": "sqlalchemy.exc.OperationalError: (psycopg2.pool.PoolError) connection pool exhausted, max pool size: 20, current checked out: 20",
        "module": "api.routes.documents",
        "function": "batch_update_metadata",
        "line": 234,
        "container": "api-server-5c8d7e6f-8k9l0",
        "trace_id": "8d1e2f6a-5b7c-8d9e-0f1a-2b3c4d5e6f7a",
        "org_id": "org_8xY7zWvUtR",
        "org_name": "TechStart Inc",
    },
    
    # OAuth failure (standalone critical error)
    {
        "id": "err-2e8f7a6b",
        "timestamp": "2024-01-15T10:26:00.890Z",
        "level": "ERROR",
        "message": "requests.exceptions.HTTPError: 401 Client Error: Unauthorized for url: https://oauth2.googleapis.com/token - {\"error\": \"invalid_grant\", \"error_description\": \"Token has been expired or revoked.\"}",
        "module": "integrations.oauth",
        "function": "refresh_access_token",
        "line": 156,
        "container": "sync-worker-7d9f8b6c4-xk2pq",
        "trace_id": "9e2f3a7b-6c8d-9e0f-1a2b-3c4d5e6f7a8b",
        "org_id": "org_2kL9mNpQrS",
        "org_name": "Acme Corporation",
    },
    
    # File processing error (standalone)
    {
        "id": "err-3f9a8b7c",
        "timestamp": "2024-01-15T10:27:30.123Z",
        "level": "ERROR",
        "message": "pypdf.errors.PdfReadError: EOF marker not found. File may be corrupted or encrypted: /tmp/processing/doc_8x7y6z.pdf",
        "module": "processors.document",
        "function": "extract_text_from_pdf",
        "line": 89,
        "container": "processor-worker-3a4b5c-7d8e9",
        "trace_id": "0f3a4b8c-7d9e-0f1a-2b3c-4d5e6f7a8b9c",
        "org_id": "org_4pQ3rStUvW",
        "org_name": "Globex Systems",
    },
]

# Additional errors for extended demo
EXTENDED_ERRORS: List[Dict[str, Any]] = [
    {
        "id": "err-4a0b9c8d",
        "timestamp": "2024-01-15T10:28:00.456Z",
        "level": "ERROR",
        "message": "slack_sdk.errors.SlackApiError: The request to the Slack API failed. (url: https://www.slack.com/api/conversations.history) The server responded with: {'ok': False, 'error': 'ratelimited', 'retry_after': 30}",
        "module": "connectors.slack",
        "function": "fetch_channel_messages",
        "line": 178,
        "container": "sync-worker-7d9f8b6c4-m3n4o",
        "trace_id": "1a4b5c9d-8e0f-1a2b-3c4d-5e6f7a8b9c0d",
        "org_id": "org_8xY7zWvUtR",
        "org_name": "TechStart Inc",
    },
    {
        "id": "err-5b1c0d9e",
        "timestamp": "2024-01-15T10:28:30.789Z",
        "level": "WARNING",
        "message": "urllib3.exceptions.MaxRetryError: HTTPSConnectionPool(host='api.notion.com', port=443): Max retries exceeded with url: /v1/blocks/... (Caused by ResponseError('too many 503 error responses'))",
        "module": "connectors.notion",
        "function": "get_block_children",
        "line": 92,
        "container": "sync-worker-7d9f8b6c4-xk2pq",
        "trace_id": "2b5c6d0e-9f1a-2b3c-4d5e-6f7a8b9c0d1e",
        "org_id": "org_2kL9mNpQrS",
        "org_name": "Acme Corporation",
    },
    {
        "id": "err-6c2d1e0f",
        "timestamp": "2024-01-15T10:29:00.012Z",
        "level": "ERROR",
        "message": "MemoryError: Unable to allocate 2.4 GiB for an array with shape (320000000,) and data type float64 - killed by OOM (cgroup memory limit: 4Gi, current: 3.98Gi)",
        "module": "processors.embedding",
        "function": "generate_embeddings_batch",
        "line": 67,
        "container": "processor-worker-3a4b5c-2f3g4",
        "trace_id": "3c6d7e1f-0a2b-3c4d-5e6f-7a8b9c0d1e2f",
        "org_id": "org_6nM5oLkJiH",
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
    all_errors = [e.copy() for e in SAMPLE_ERRORS]
    if include_extended:
        all_errors.extend([e.copy() for e in EXTENDED_ERRORS])
    
    # Update timestamps to be recent (within last 5-10 minutes)
    now = datetime.utcnow()
    base_time = now - timedelta(minutes=10)
    
    for i, error in enumerate(all_errors):
        # Stagger timestamps realistically
        offset_seconds = (i * 45) + random.randint(0, 30)
        error["timestamp"] = (base_time + timedelta(seconds=offset_seconds)).strftime("%Y-%m-%dT%H:%M:%S.") + f"{random.randint(100, 999)}Z"
    
    return all_errors[:count]
