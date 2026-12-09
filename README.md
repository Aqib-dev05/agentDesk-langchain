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
│   │   └── base.py
│   │
│   ├── models/
│   ├── routes/
│   ├── controllers/
│   ├── middleware/
│   │   └── request_logging.py
│   │
│   ├── dependencies.py
│   └── main.py
│
├── .env.example
├── pyproject.toml
└── README.md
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

Create a `.env` file in the backend directory.

```env
DATABASE_URL=postgresql+psycopg://username:password@localhost:5432/agentdesk
```

Update the database credentials according to your PostgreSQL configuration.

### 4. Run the Development Server

```bash
uv run uvicorn src.main:app --reload
```

The backend will be available at:

```text
http://127.0.0.1:8000
```

## 📚 API Documentation

FastAPI provides interactive API documentation.

| Resource | URL |
|---|---|
| Swagger UI | `/docs` |
| ReDoc | `/redoc` |
| Health Check | `/health` |
| Users | `/api/v1/users` |
| Projects | `/api/v1/projects` |
| Tasks | `/api/v1/tasks` |
| Notes | `/api/v1/notes` |

## 🧠 AI Architecture (Planned)

AgentDesk aims to implement an intelligent agent architecture using LangChain and LangGraph.

Core components:

- **Agent Execution:** Use LangChain agents to understand user requests and select appropriate tools.
- **Custom Tools:** Connect the AI agent with application services.
- **Short-Term Memory:** Use PostgreSQL checkpointing with LangGraph `PostgresSaver`.
- **Long-Term Memory:** Use LangGraph `PostgresStore` for persistent user-specific memories.
- **Human-in-the-Loop:** Require user approval for sensitive or destructive operations.
- **Middleware:** Handle agent execution hooks, validation, and execution controls.

## 🚧 Development Status

AgentDesk is currently under active development.

| Component | Status |
|---|---|
| FastAPI Setup | In Progress |
| PostgreSQL Connection | In Progress |
| Database Models | Initial Setup |
| API Routes | Initial Setup |
| Controllers | Initial Setup |
| Authentication | Planned |
| CRUD Operations | Planned |
| AI Agent | Planned |
| Custom Tools | Planned |
| Short-Term Memory | Planned |
| Long-Term Memory | Planned |

## 🎯 Project Goal

The ultimate goal of AgentDesk is to build a personal AI assistant that doesn't just answer questions but can understand user intentions, interact with application services, remember important information, and autonomously assist with everyday productivity tasks under appropriate user controls.

---

**Developed by [Aqib Ali](https://github.com/Aqib-dev05)**
