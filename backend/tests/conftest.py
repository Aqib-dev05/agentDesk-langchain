"""Test setup: a throwaway embedded Postgres plus a scripted fake chat model.

Environment variables must be set before any application module is imported, so
this runs at conftest import time.
"""

import os
import secrets
import tempfile
import uuid
from collections import deque

import pgserver
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage
from langchain_core.outputs import ChatGeneration, ChatResult

_pg = pgserver.get_server(tempfile.mkdtemp(prefix="agentdesk-pg-"), cleanup_mode="stop")

os.environ["DATABASE_URL"] = _pg.get_uri().replace(
    "postgresql://", "postgresql+psycopg://", 1
)
os.environ["JWT_SECRET"] = secrets.token_urlsafe(48)
os.environ["GEMINI_API_KEY"] = "test-key"
os.environ["LC_MODEL"] = "scripted-test-model"

# Replies the fake model will return, in order. Tests push AIMessages onto this.
SCRIPT: deque[AIMessage] = deque()


class ScriptedModel(BaseChatModel):
    @property
    def _llm_type(self) -> str:
        return "scripted"

    def bind_tools(self, tools, **kwargs):
        return self

    def _generate(self, messages, stop=None, run_manager=None, **kwargs):
        # An empty script raises IndexError, which simulates a provider failure.
        return ChatResult(generations=[ChatGeneration(message=SCRIPT.popleft())])


def tool_call(name: str, **args) -> AIMessage:
    return AIMessage(
        content="",
        tool_calls=[{"name": name, "args": args, "id": f"call_{uuid.uuid4().hex[:8]}"}],
    )


def say(text: str) -> AIMessage:
    return AIMessage(content=text)


@pytest.fixture(autouse=True)
def _clear_script():
    SCRIPT.clear()
    yield
    SCRIPT.clear()


@pytest_asyncio.fixture(scope="session")
async def app():
    import agent as agent_module

    agent_module.build_model = lambda: ScriptedModel()

    from main import app as fastapi_app

    async with fastapi_app.router.lifespan_context(fastapi_app):
        yield fastapi_app


@pytest_asyncio.fixture(scope="session")
async def client(app):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        yield c


async def make_user(client: AsyncClient, password: str = "correct-horse-1") -> dict:
    email = f"user-{uuid.uuid4().hex[:10]}@example.com"
    res = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": password, "display_name": "Test User"},
    )
    assert res.status_code == 201, res.text
    login = await client.post(
        "/api/v1/auth/login", json={"email": email, "password": password}
    )
    assert login.status_code == 200, login.text
    tokens = login.json()
    return {
        "email": email,
        "password": password,
        "id": res.json()["id"],
        "tokens": tokens,
        "headers": {"Authorization": f"Bearer {tokens['access_token']}"},
    }


@pytest_asyncio.fixture
async def user(client):
    return await make_user(client)


@pytest_asyncio.fixture
async def other_user(client):
    return await make_user(client)
