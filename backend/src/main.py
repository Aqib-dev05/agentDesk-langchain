import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from database.connection import engine
from routes import notes, projects, tasks
from middleware.request_logging import request_logging_middleware
from routes import users

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    await engine.dispose()


app = FastAPI(
    title="AgentDesk API",
    version="0.1.0",
    lifespan=lifespan,
)

app.middleware("http")(request_logging_middleware)

app.include_router(users.router, prefix="/api/v1")
app.include_router(projects.router, prefix="/api/v1")
app.include_router(tasks.router, prefix="/api/v1")
app.include_router(notes.router, prefix="/api/v1")


@app.get("/health", tags=["Health"])
async def health_check():
    return {"status": "ok", "app": "AgentDesk"}
