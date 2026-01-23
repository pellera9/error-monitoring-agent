# Error Monitoring Agent Demo

An intelligent error monitoring agent powered by **Airweave** and LLMs. This demo showcases how to build a production-grade error monitoring system with semantic clustering, context-aware search, and automated severity analysis.

![Error Monitoring Agent](https://airweave.ai/og-image.png)

## Features

- **Semantic Clustering**: LLM groups similar errors together to reduce noise
- **Context Search**: Airweave finds related code, tickets, and documentation
- **Severity Analysis**: LLM determines severity (S1-S4) with reasoning
- **Real-time Visualization**: Watch errors flow through the pipeline step-by-step
- **Alert Previews**: See what Slack and Linear alerts would look like

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Web UI (React)                          │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Pipeline Visualizer with Real-time Updates          │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────┬───────────────────────────────────┘
                          │ WebSocket
┌─────────────────────────▼───────────────────────────────────┐
│                   FastAPI Backend                            │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│  │ Cluster  │→ │ Search   │→ │ Analyze  │→ │ Preview  │    │
│  │ (LLM)    │  │(Airweave)│  │ (LLM)    │  │ Alerts   │    │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘    │
└─────────────────────────────────────────────────────────────┘
                          │
          ┌───────────────┴───────────────┐
          ▼                               ▼
   ┌─────────────┐                 ┌─────────────┐
   │   Airweave  │                 │   OpenAI /  │
   │   Search    │                 │  Anthropic  │
   └─────────────┘                 └─────────────┘
```

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- Airweave API key ([sign up at airweave.ai](https://airweave.ai))
- OpenAI or Anthropic API key

### 1. Clone and Setup

```bash
# Clone the repo
git clone https://github.com/airweave/error-monitoring-agent-demo
cd error-monitoring-agent-demo

# Copy environment file
cp .env.example .env
```

### 2. Configure Environment

Edit `.env` with your API keys:

```env
# Airweave (required for context search)
AIRWEAVE_API_KEY=your_airweave_api_key
AIRWEAVE_API_URL=https://api.airweave.ai
AIRWEAVE_COLLECTION_ID=your_collection_id

# LLM Provider (choose one)
ANTHROPIC_API_KEY=your_anthropic_key  # Recommended
# or
OPENAI_API_KEY=your_openai_key
```

### 3. Start the Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Start the server
uvicorn main:app --reload --port 8000
```

### 4. Start the Frontend

```bash
cd frontend

# Install dependencies
npm install

# Start dev server
npm run dev
```

### 5. Open the Demo

Visit [http://localhost:3000](http://localhost:3000) and click "Run Demo"!

## How It Works

### Pipeline Steps

1. **Raw Errors** - Sample production errors are loaded
2. **Semantic Clustering** - LLM groups similar errors:
   - "HTTP 429 downloading file A" + "HTTP 429 downloading file B" → "Rate limiting errors during file downloads"
3. **Context Search** - Airweave finds:
   - Related code from GitHub
   - Similar tickets from Linear
   - Relevant documentation
4. **Severity Analysis** - LLM determines:
   - Severity level (S1-S4)
   - Root cause
   - Impact assessment
   - Suggested actions
5. **Alert Preview** - See formatted Slack/Linear alerts

### Severity Levels

| Level | Description | Example |
|-------|-------------|---------|
| S1 | Critical - Complete outage | Database completely down |
| S2 | High - Major feature broken | Auth system failing |
| S3 | Medium - Feature degraded | Rate limiting errors |
| S4 | Low - Minor issue | Single user timeout |

## Project Structure

```
support-agent/
├── backend/
│   ├── main.py              # FastAPI app + WebSocket
│   ├── pipeline/
│   │   ├── clustering.py    # LLM semantic clustering
│   │   ├── search.py        # Airweave context search
│   │   └── analysis.py      # Severity analysis
│   ├── samples/
│   │   └── errors.py        # Sample error data
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── hooks/           # WebSocket hook
│   │   └── App.tsx          # Main app
│   └── package.json
├── .env.example
└── README.md
```

## Customization

### Using Your Own Data

Replace the sample errors in `backend/samples/errors.py` or send custom errors via the API:

```python
# Via WebSocket
ws.send(json.dumps({
    "type": "run",
    "config": {
        "use_sample_data": False,
        "custom_errors": [
            {
                "id": "err-001",
                "level": "ERROR",
                "message": "Your error message",
                "module": "your_module",
                "function": "your_function",
                "org_id": "org-123",
                "org_name": "Your Org"
            }
        ]
    }
}))
```

### Connecting to Real Airweave Collection

1. Create a collection in [Airweave](https://app.airweave.ai)
2. Connect your data sources (GitHub, Linear, etc.)
3. Update `AIRWEAVE_COLLECTION_ID` in `.env`

The search will now find real code and tickets related to your errors!

## API Reference

### REST Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/` | GET | Health check |
| `/api/config` | GET | Get configuration status |
| `/api/samples` | GET | Get sample error data |
| `/api/run` | POST | Start pipeline run |

### WebSocket Events

Connect to `/ws/pipeline` for real-time updates:

**Client → Server:**
```json
{ "type": "run", "config": { "use_sample_data": true } }
```

**Server → Client:**
```json
{ "type": "step_completed", "step_id": "clustering", "state": { ... } }
```

## Learn More

- [Airweave Documentation](https://docs.airweave.ai)
- [Airweave SDK](https://github.com/airweave/airweave-python)
- [Blog: Building Intelligent Error Monitoring](https://airweave.ai/blog)

## License

MIT License - feel free to use this as a starting point for your own error monitoring system!

---

Built with ❤️ by [Airweave](https://airweave.ai)
