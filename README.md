# Intelligent Error Monitoring Agent

Build production-grade error monitoring with **semantic understanding**. This demo shows how [Airweave](https://airweave.ai) transforms raw errors into actionable insights by connecting your codebase, tickets, and documentation.

## Why This Exists

Error monitoring tools give you alerts. What you actually need is **context**:
- What code is involved?
- Has someone already worked on this?
- Is this a new issue or a regression?

This agent uses Airweave to automatically find that context and make intelligent decisions about severity, deduplication, and alerting.

## What It Does

```
Raw Errors → [Clustering] → [Context Search] → [Analysis] → Intelligent Alerts
                  │               │               │
                  └── LLM groups  └── Airweave    └── Severity + status
                      similar         finds code,     determination with
                      errors          tickets, docs   suppression logic
```

**Key Features:**
- **Multi-stage clustering** reduces 50 similar errors to 1 actionable alert
- **Context enrichment** from your GitHub, Linear, Notion via Airweave
- **Smart suppression** - NEW/REGRESSION alerts immediately, ONGOING only when critical
- **Preview mode** - see exactly what would happen without real integrations

## Getting Started

### 30-Second Demo (Sample Data)

```bash
# Clone and setup
git clone https://github.com/airweave-ai/error-monitoring-demo
cd error-monitoring-demo
cp .env.example .env

# Add your API keys to .env:
# AIRWEAVE_API_KEY=your_key
# AIRWEAVE_COLLECTION_ID=your_collection
# ANTHROPIC_API_KEY=your_key (or OPENAI_API_KEY)

# Start backend
cd backend && python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Start frontend (new terminal)
cd frontend && npm install && npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and click **Run Demo**.

### Connect Real Data Sources

The demo uses sample data by default. To connect real errors:

```bash
# Sentry
DATA_SOURCE=sentry
SENTRY_AUTH_TOKEN=your_token
SENTRY_ORG_SLUG=your_org

# Or Azure Log Analytics
DATA_SOURCE=azure
AZURE_LOG_ANALYTICS_WORKSPACE_ID=...
```

See [docs/CONFIGURATION.md](docs/CONFIGURATION.md) for all options.

### Enable Real Integrations

By default, Linear and Slack show **previews** of what would be created:

```bash
# Enable real Linear tickets
LINEAR_ENABLED=true
LINEAR_API_KEY=your_key
LINEAR_TEAM_ID=your_team

# Enable real Slack alerts
SLACK_ENABLED=true
SLACK_BOT_TOKEN=xoxb-your-token
SLACK_CHANNEL_ID=C...
```

## How It Works

### 1. Multi-Stage Clustering

Errors are grouped in 3 stages to reduce LLM costs while catching semantic similarity:

| Stage | Method | Example |
|-------|--------|---------|
| 1. Strict | module+function+line | Exact same error location |
| 2. Regex | error_type+module | All HTTP 429s in sync_worker |
| 3. LLM | Semantic similarity | "Rate limit" + "Too many requests" |

### 2. Context from Airweave

Each error cluster is enriched with relevant context:

```python
# What Airweave searches for:
code_snippets = airweave.search_code("timeout sync_worker process_batch")
related_tickets = airweave.search_tickets("timeout in batch processing")
documentation = airweave.search_docs("sync worker troubleshooting")
```

This is what makes the agent "intelligent" - it understands your codebase.

### 3. Status Determination

| Status | Meaning | Action |
|--------|---------|--------|
| `NEW` | First occurrence | Create ticket + Alert |
| `REGRESSION` | Was fixed, came back | Reopen ticket + Alert |
| `ONGOING` | Known issue | Comment on ticket (suppressed) |

### 4. Smart Suppression

Not every error needs an alert:

- ✅ `NEW` or `REGRESSION` → Always alert
- ✅ `S1`/`S2` severity → Always alert (override suppression)
- ❌ `ONGOING` with open ticket → Suppress (don't spam)
- ❌ Muted signatures → Suppress
- ❌ Alerted within 24h → Suppress

## Project Structure

```
├── backend/
│   ├── main.py              # FastAPI + WebSocket
│   ├── config.py            # Configuration management
│   ├── state.py             # JSON-based state storage
│   ├── schemas.py           # Pydantic data models
│   ├── sources/             # Data sources (sample, azure, sentry)
│   ├── clients/             # External APIs (airweave, linear, slack)
│   └── pipeline/            # Processing stages
│       ├── clustering.py    # Multi-stage clustering
│       ├── enrichment.py    # Airweave context search
│       ├── analysis.py      # Severity + status
│       ├── semantic_matcher.py # Ticket/mute matching
│       └── actions.py       # Execute integrations
├── frontend/                # React visualization
├── docs/
│   ├── CONFIGURATION.md     # All config options
│   └── ARCHITECTURE.md      # Deep dive
└── .env.example
```

## API Reference

### REST Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/config` | Configuration status |
| `GET /api/state` | State storage stats |
| `GET /api/samples` | Sample error data |
| `POST /api/mute` | Mute an error signature |
| `DELETE /api/mute/{sig}` | Unmute |

### WebSocket

Connect to `/ws` for real-time pipeline updates:

```javascript
const ws = new WebSocket('ws://localhost:8000/ws');
ws.send(JSON.stringify({ action: 'run_pipeline' }));
ws.onmessage = (e) => console.log(JSON.parse(e.data));
```

## Customization

### Adding a New Data Source

1. Create `backend/sources/your_source.py`:
```python
from sources.base import DataSource

class YourSource(DataSource):
    @property
    def name(self) -> str:
        return "Your Source"
    
    async def fetch_errors(self, window_minutes=30, limit=100):
        # Fetch and normalize errors
        return [RawError(...) for error in your_api.get_errors()]
```

2. Register in `sources/__init__.py`

### Modifying Severity Logic

Edit `pipeline/analysis.py` - the `analyze` method uses an LLM prompt that you can customize.

### Adding New Integrations

Follow the pattern in `clients/` - each client has a preview fallback when not configured.

## Learn More

- [Airweave Documentation](https://docs.airweave.ai)
- [Configuration Guide](docs/CONFIGURATION.md)
- [Architecture Deep Dive](docs/ARCHITECTURE.md)

## License

MIT License - use this as a starting point for your own error monitoring system.

---

Built with [Airweave](https://airweave.ai) - make any app searchable for your agent.
