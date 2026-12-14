# AgentDesk 🤖

**Your Personal AI-Powered Productivity Assistant**

AgentDesk is an AI-powered personal productivity assistant designed to help developers and individuals manage their daily work through natural language interactions.

It combines AI agents, tool calling, persistent memory, and a structured backend to provide an intelligent workspace for managing projects, tasks, notes, and reminders.

## ✨ Key Features

- **AI Agent:** Interact with an AI assistant using natural language.
- **Task Management:** Create, organize, and manage tasks.
- **Project Management:** Keep projects and related work organized.
- **Notes Management:** Store and manage important information.
- **Reminders:** Manage upcoming activities and deadlines.
- **Tool Calling:** Allow AI agents to interact with application functionality through custom tools.
- **Short-Term Memory:** Maintain conversation context across interactions.
- **Long-Term Memory:** Store and retrieve useful information across sessions.
- **Persistent Storage:** Store application data in PostgreSQL.

## 🛠️ Tech Stack

### Backend
- Python
- FastAPI
- SQLAlchemy 2.0 (Async)
- Pydantic
- PostgreSQL
- Psycopg 3
- Alembic
- PyJWT + bcrypt (authentication)

### Frontend
- React 19 + Vite
- Tailwind CSS v4
- React Router
- lucide-react (icons)
- react-markdown (assistant replies)

### AI & Agent Framework
- LangChain
- LangGraph
- LangChain Tools
- LangGraph Memory

### Development Tools
- uv
- Uvicorn
- Git

## 📁 Project Structure

```text
backend/
│
├── src/
│   ├── database/
│   │   ├── connection.py
│   │   ├── base.py
│   │   └── models.py          # User, Project, Task, Note
│   │
│   ├── models/
│   │   └── schemas.py         # Pydantic request/response schemas
│   ├── routes/                # auth, users, projects, tasks, notes, agent
│   ├── controllers/           # business logic (shared by routes and agent tools)
│   ├── tools/                 # tools the AI agent can call
│   │   ├── tasks.py
│   │   ├── projects.py
│   │   ├── notes.py
│   │   ├── memory.py          # long-term memory
│   │   └── utility.py
│   ├── middleware/
│   │   └── request_logging.py
│   │
│   ├── agent.py               # LangChain create_agent + Postgres memory
│   ├── security.py            # password hashing + JWT
│   ├── config.py              # environment settings
│   ├── exceptions.py
│   ├── dependencies.py        # DB session, current user, agent
│   └── main.py
│
├── tests/
├── .env.example
└── pyproject.toml

frontend/
│
├── src/
│   ├── pages/                 # Dashboard, Tasks, Projects, Notes, AI Assistant, Profile, auth
│   ├── components/            # layout, modals, task/project forms, UI kit
│   ├── context/               # auth, theme and toast providers
│   ├── hooks/                 # useQuery data-fetching hook
│   ├── lib/                   # API client (token refresh), formatting, constants
│   ├── App.jsx                # routes
│   └── main.jsx
│
├── .env.example
├── vite.config.js             # Tailwind plugin + /api proxy to the backend
└── package.json
```

## ⚙️ Getting Started

### Prerequisites

Make sure you have the following installed:

- Python 3.12+
- PostgreSQL
- uv

### 1. Clone the Repository

```bash
git clone https://github.com/Aqib-dev05/agentDesk-langchain.git

cd agentDesk-langchain/backend
```

### 2. Install Dependencies

```bash
uv sync
```

### 3. Environment Variables

Copy `.env.example` to `.env` in the backend directory and fill it in.

```env
DATABASE_URL=postgresql+psycopg://username:password@localhost:5432/agentdesk
JWT_SECRET=<at least 32 characters>
GEMINI_API_KEY=<your key>      # optional, enables the AI agent
LC_MODEL=gemini-2.5-flash      # optional, enables the AI agent
```

Generate a secret with `python -c "import secrets; print(secrets.token_urlsafe(48))"`.
Without `GEMINI_API_KEY` and `LC_MODEL` the API still works and the `/agent` endpoints return 503.
Tables are created automatically on startup.

### 4. Run the Development Server

```bash
uv run uvicorn main:app --reload --app-dir src
```

### 5. Run the Tests

```bash
uv run pytest
```

The tests start a temporary embedded PostgreSQL and use a scripted fake model, so no
database or API key is needed.

The backend will be available at:

```text
http://127.0.0.1:8000
```

### 6. Run the Frontend

In a second terminal (the backend must be running):

```bash
cd frontend
bun install      # or: npm install
bun run dev      # or: npm run dev
```

Open `http://localhost:5173`. The dev server proxies `/api` to the backend on port 8000,
so no CORS setup is needed. If the backend runs elsewhere, set `VITE_PROXY_TARGET`
(see `frontend/.env.example`). For a production build run `bun run build`; the output goes to
`frontend/dist`, and `VITE_API_URL` must point at the deployed API.

The app covers sign up and sign in, a dashboard, tasks, projects (with per-project progress),
notes with search, the AI assistant chat with saved conversations, profile and security
settings, and a light/dark theme.

## 📚 API Documentation

FastAPI provides interactive API documentation.

| Resource | URL |
|---|---|
| Swagger UI | `/docs` |
| ReDoc | `/redoc` |
| Health Check | `/health` |
| Auth (register, login, refresh, logout) | `/api/v1/auth` |
| Current user (profile, password, delete) | `/api/v1/users/me` |
| Projects | `/api/v1/projects` |
| Tasks | `/api/v1/tasks` |
| Notes | `/api/v1/notes` |
| AI agent chat and conversation history | `/api/v1/agent` |

All endpoints except `/health` and `/api/v1/auth/register|login|refresh` need an
`Authorization: Bearer <access_token>` header. Every user only ever sees their own data.

### Authentication

- Passwords are hashed with bcrypt (SHA-256 pre-hash, so long passwords work).
- `POST /auth/login` returns a short-lived access token and a longer-lived refresh token (JWT, HS256).
- `POST /auth/logout` and changing the password invalidate every token issued before that moment.

## 🧠 AI Architecture

The agent is built with LangChain's `create_agent` (`backend/src/agent.py`).

- **Agent Execution:** `POST /api/v1/agent/chat` sends a message; omit `thread_id` to start a new conversation and send the returned one to continue it.
- **Custom Tools:** `backend/src/tools/` lets the agent create, list, update and delete tasks, projects and notes (each with a single and a bulk delete tool), read the current time, and save or recall memories. Tools reuse the same controllers as the REST API and only ever act as the authenticated user.
- **Short-Term Memory:** Conversation state is checkpointed in PostgreSQL with LangGraph `AsyncPostgresSaver`.
- **Long-Term Memory:** Per-user memories are stored with LangGraph `AsyncPostgresStore`.
- **Middleware:** `ModelCallLimitMiddleware` caps model calls per request.
- **Safety:** Delete tools are user-scoped, capped at 50 ids per bulk call, and the system prompt requires explicit user intent plus confirmation for bulk or ambiguous deletes. Enforced human-in-the-loop approval (LangChain `HumanInTheLoopMiddleware`) is still planned.

## 🚧 Development Status

AgentDesk is currently under active development.

| Component | Status |
|---|---|
| FastAPI Setup | Done |
| PostgreSQL Connection | Done |
| Database Models | Done |
| API Routes | Done |
| Controllers | Done |
| Authentication (JWT) | Done |
| CRUD Operations | Done |
| AI Agent | Done |
| Custom Tools | Done |
| Short-Term Memory | Done |
| Long-Term Memory | Done |
| Human-in-the-Loop | Planned |
| Database Migrations (Alembic) | Planned |
| Frontend (React + Tailwind) | Done |

## 🎯 Project Goal

The ultimate goal of AgentDesk is to build a personal AI assistant that doesn't just answer questions but can understand user intentions, interact with application services, remember important information, and autonomously assist with everyday productivity tasks under appropriate user controls.

---

**Developed by [Aqib Ali](https://github.com/Aqib-dev05)**
