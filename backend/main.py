"""
FastAPI backend for the Error Monitoring Agent demo.
Provides REST API and WebSocket for real-time pipeline visualization.
"""
import asyncio
import json
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime
from typing import List, Dict, Any, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from samples import get_sample_errors
from pipeline import ErrorClusterer, ContextSearcher, ErrorAnalyzer

# Load environment variables
load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


# --- Pydantic Models ---

class PipelineConfig(BaseModel):
    """Configuration for running the pipeline."""
    use_sample_data: bool = True
    custom_errors: Optional[List[Dict[str, Any]]] = None
    include_extended_samples: bool = False


class PipelineStep(BaseModel):
    """Represents a single step in the pipeline."""
    id: str
    name: str
    status: str  # "pending", "running", "completed", "error"
    data: Optional[Dict[str, Any]] = None
    reasoning: Optional[str] = None
    duration_ms: Optional[int] = None


class PipelineState(BaseModel):
    """Current state of the pipeline."""
    run_id: str
    status: str  # "idle", "running", "completed", "error"
    current_step: int
    steps: List[PipelineStep]
    started_at: Optional[str] = None
    completed_at: Optional[str] = None


# --- WebSocket Connection Manager ---

class ConnectionManager:
    """Manages WebSocket connections for real-time updates."""
    
    def __init__(self):
        self.active_connections: List[WebSocket] = []
    
    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"Client connected. Total connections: {len(self.active_connections)}")
    
    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)
        logger.info(f"Client disconnected. Total connections: {len(self.active_connections)}")
    
    async def broadcast(self, message: dict):
        """Send message to all connected clients."""
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                logger.error(f"Error sending message: {e}")


manager = ConnectionManager()


# --- Pipeline Execution ---

async def run_pipeline(config: PipelineConfig) -> PipelineState:
    """
    Run the error monitoring pipeline with real-time updates.
    """
    run_id = f"run-{datetime.utcnow().strftime('%Y%m%d-%H%M%S')}"
    
    # Initialize pipeline state
    steps = [
        PipelineStep(id="raw-errors", name="Raw Errors", status="pending"),
        PipelineStep(id="clustering", name="Semantic Clustering", status="pending"),
        PipelineStep(id="context-search", name="Context Search", status="pending"),
        PipelineStep(id="analysis", name="Severity Analysis", status="pending"),
        PipelineStep(id="alert-preview", name="Alert Preview", status="pending"),
    ]
    
    state = PipelineState(
        run_id=run_id,
        status="running",
        current_step=0,
        steps=steps,
        started_at=datetime.utcnow().isoformat()
    )
    
    # Broadcast initial state
    await manager.broadcast({"type": "pipeline_started", "state": state.model_dump()})
    
    try:
        # Initialize pipeline components
        clusterer = ErrorClusterer()
        searcher = ContextSearcher()
        analyzer = ErrorAnalyzer()
        
        # Step 1: Raw Errors
        state.current_step = 0
        state.steps[0].status = "running"
        await manager.broadcast({"type": "step_started", "step_id": "raw-errors", "state": state.model_dump()})
        
        start_time = datetime.utcnow()
        
        if config.use_sample_data:
            errors = get_sample_errors(include_extended=config.include_extended_samples)
        else:
            errors = config.custom_errors or []
        
        state.steps[0].status = "completed"
        state.steps[0].data = {
            "error_count": len(errors),
            "errors": errors,
            "orgs_affected": list(set(e.get("org_name", "Unknown") for e in errors))
        }
        state.steps[0].duration_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
        
        await manager.broadcast({"type": "step_completed", "step_id": "raw-errors", "state": state.model_dump()})
        await asyncio.sleep(0.5)  # Brief pause for visual effect
        
        # Step 2: Semantic Clustering
        state.current_step = 1
        state.steps[1].status = "running"
        await manager.broadcast({"type": "step_started", "step_id": "clustering", "state": state.model_dump()})
        
        start_time = datetime.utcnow()
        clusters = await clusterer.cluster_errors(errors)
        
        state.steps[1].status = "completed"
        state.steps[1].data = {
            "cluster_count": len(clusters),
            "clusters": clusters,
            "reduction": f"{len(errors)} errors → {len(clusters)} clusters"
        }
        state.steps[1].reasoning = clusterer.last_reasoning
        state.steps[1].duration_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
        
        await manager.broadcast({"type": "step_completed", "step_id": "clustering", "state": state.model_dump()})
        await asyncio.sleep(0.3)
        
        # Step 3: Context Search (Airweave)
        state.current_step = 2
        state.steps[2].status = "running"
        await manager.broadcast({"type": "step_started", "step_id": "context-search", "state": state.model_dump()})
        
        start_time = datetime.utcnow()
        context_results = await searcher.search_context(clusters)
        
        state.steps[2].status = "completed"
        state.steps[2].data = {
            "results": context_results,
            "sources_searched": ["GitHub Code", "Linear Tickets", "Documentation"]
        }
        state.steps[2].duration_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
        
        await manager.broadcast({"type": "step_completed", "step_id": "context-search", "state": state.model_dump()})
        await asyncio.sleep(0.3)
        
        # Step 4: Severity Analysis
        state.current_step = 3
        state.steps[3].status = "running"
        await manager.broadcast({"type": "step_started", "step_id": "analysis", "state": state.model_dump()})
        
        start_time = datetime.utcnow()
        analysis_results = await analyzer.analyze_errors(clusters, context_results)
        
        state.steps[3].status = "completed"
        state.steps[3].data = {
            "analyses": analysis_results
        }
        state.steps[3].reasoning = analyzer.last_reasoning
        state.steps[3].duration_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
        
        await manager.broadcast({"type": "step_completed", "step_id": "analysis", "state": state.model_dump()})
        await asyncio.sleep(0.3)
        
        # Step 5: Alert Preview
        state.current_step = 4
        state.steps[4].status = "running"
        await manager.broadcast({"type": "step_started", "step_id": "alert-preview", "state": state.model_dump()})
        
        start_time = datetime.utcnow()
        
        # Generate alert previews
        alerts = []
        for analysis in analysis_results:
            alert = {
                "signature": analysis["signature"],
                "severity": analysis["severity"],
                "title": f"[{analysis['severity']}] {analysis['signature'][:80]}",
                "description": analysis.get("root_cause", ""),
                "affected_orgs": analysis.get("affected_orgs", []),
                "slack_preview": _generate_slack_preview(analysis),
                "linear_preview": _generate_linear_preview(analysis),
            }
            alerts.append(alert)
        
        state.steps[4].status = "completed"
        state.steps[4].data = {
            "alerts": alerts,
            "total_alerts": len(alerts)
        }
        state.steps[4].duration_ms = int((datetime.utcnow() - start_time).total_seconds() * 1000)
        
        await manager.broadcast({"type": "step_completed", "step_id": "alert-preview", "state": state.model_dump()})
        
        # Pipeline complete
        state.status = "completed"
        state.completed_at = datetime.utcnow().isoformat()
        await manager.broadcast({"type": "pipeline_completed", "state": state.model_dump()})
        
    except Exception as e:
        logger.error(f"Pipeline error: {e}", exc_info=True)
        state.status = "error"
        if state.current_step < len(state.steps):
            state.steps[state.current_step].status = "error"
        await manager.broadcast({"type": "pipeline_error", "error": str(e), "state": state.model_dump()})
    
    return state


def _generate_slack_preview(analysis: Dict[str, Any]) -> Dict[str, Any]:
    """Generate a Slack message preview."""
    severity_emoji = {
        "S1": "🔴",
        "S2": "🟠", 
        "S3": "🟡",
        "S4": "🔵"
    }
    
    return {
        "blocks": [
            {
                "type": "header",
                "text": f"{severity_emoji.get(analysis['severity'], '⚪')} {analysis['severity']}: {analysis['signature'][:60]}"
            },
            {
                "type": "section",
                "text": analysis.get("root_cause", "Error detected in production")
            },
            {
                "type": "context",
                "text": f"Affected: {', '.join(analysis.get('affected_orgs', ['Unknown']))}"
            }
        ]
    }


def _generate_linear_preview(analysis: Dict[str, Any]) -> Dict[str, Any]:
    """Generate a Linear ticket preview."""
    return {
        "title": f"[{analysis['severity']}] {analysis['signature'][:80]}",
        "description": f"""## Summary
{analysis.get('root_cause', 'Error detected')}

## Impact
- Organizations affected: {len(analysis.get('affected_orgs', []))}
- Severity: {analysis['severity']}

## Suggested Action
{analysis.get('suggested_action', 'Investigate and resolve')}
""",
        "priority": {"S1": 1, "S2": 2, "S3": 3, "S4": 4}.get(analysis["severity"], 3),
        "labels": ["bug", "monitoring", analysis["severity"].lower()]
    }


# --- FastAPI App ---

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    logger.info("Starting Error Monitoring Agent Demo...")
    yield
    logger.info("Shutting down...")


app = FastAPI(
    title="Error Monitoring Agent Demo",
    description="Intelligent error monitoring with LLM clustering and Airweave search",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify your frontend URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "status": "ok",
        "service": "Error Monitoring Agent Demo",
        "version": "1.0.0"
    }


@app.get("/api/config")
async def get_config():
    """Get current configuration status."""
    return {
        "airweave_configured": bool(os.getenv("AIRWEAVE_API_KEY")),
        "openai_configured": bool(os.getenv("OPENAI_API_KEY")),
        "anthropic_configured": bool(os.getenv("ANTHROPIC_API_KEY")),
        "llm_provider": "anthropic" if os.getenv("ANTHROPIC_API_KEY") else "openai" if os.getenv("OPENAI_API_KEY") else None
    }


@app.get("/api/samples")
async def get_samples():
    """Get sample error data."""
    return {
        "samples": get_sample_errors(include_extended=True),
        "count": len(get_sample_errors(include_extended=True))
    }


@app.post("/api/run")
async def run_demo(config: PipelineConfig):
    """
    Start a pipeline run.
    The actual execution happens via WebSocket for real-time updates.
    """
    # Run pipeline in background task
    asyncio.create_task(run_pipeline(config))
    return {"status": "started", "message": "Pipeline started. Connect to WebSocket for updates."}


@app.websocket("/ws/pipeline")
async def websocket_endpoint(websocket: WebSocket):
    """
    WebSocket endpoint for real-time pipeline updates.
    
    Messages sent:
    - pipeline_started: Pipeline execution has begun
    - step_started: A step has started processing
    - step_completed: A step has finished
    - pipeline_completed: All steps finished successfully
    - pipeline_error: An error occurred
    """
    await manager.connect(websocket)
    try:
        while True:
            # Keep connection alive and handle incoming messages
            data = await websocket.receive_text()
            message = json.loads(data)
            
            if message.get("type") == "run":
                # Client requested to run the pipeline
                config = PipelineConfig(**message.get("config", {}))
                asyncio.create_task(run_pipeline(config))
            elif message.get("type") == "ping":
                await websocket.send_json({"type": "pong"})
                
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        manager.disconnect(websocket)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
