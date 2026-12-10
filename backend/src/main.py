import logging
from contextlib import AsyncExitStack, asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import agent as agent_module
from config import settings
import database.models  # noqa: F401  (registers tables on Base.metadata)
from database.base import Base
from database.connection import engine
from exceptions import AppError
from middleware.request_logging import request_logging_middleware
from routes import agent as agent_routes
from routes import auth, notes, projects, tasks, users

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("agentdesk")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # No migrations are set up yet: create any missing tables on startup.
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncExitStack() as stack:
        if settings.agent_enabled:
            app.state.agent = await stack.enter_async_context(agent_module.open_agent())
        else:
            app.state.agent = None
            logger.warning(
                "GEMINI_API_KEY / LC_MODEL not set: /api/v1/agent endpoints are disabled."
            )
        yield

    await engine.dispose()


app = FastAPI(
    title="AgentDesk API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=False,  # auth uses a Bearer header, not cookies
    allow_methods=["*"],
    allow_headers=["*"],
)
app.middleware("http")(request_logging_middleware)


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": exc.detail},
        headers=exc.headers,
    )


app.include_router(auth.router, prefix="/api/v1")
app.include_router(users.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(notes.router, prefix="/api/v1")
app.include_router(agent_routes.router, prefix="/api/v1")


@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "ok",
        "app": "AgentDesk",
        "agent": "enabled" if settings.agent_enabled else "disabled",
    }
