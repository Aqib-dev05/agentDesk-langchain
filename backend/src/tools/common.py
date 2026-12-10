import json
import logging
import uuid
from collections.abc import Awaitable, Callable
from typing import Any

from langchain.tools import ToolRuntime
from pydantic import BaseModel, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from database.connection import SessionLocal
from exceptions import AppError, BadRequestError
from tools.context import AgentContext

logger = logging.getLogger("agentdesk.tools")

Operation = Callable[[AsyncSession, uuid.UUID], Awaitable[Any]]


def to_json(data: Any) -> str:
    return json.dumps(data, default=str, ensure_ascii=False)


def dump(schema: type[BaseModel], obj: Any) -> dict[str, Any]:
    return schema.model_validate(obj).model_dump(mode="json")


def dump_many(schema: type[BaseModel], objs: Any) -> list[dict[str, Any]]:
    return [dump(schema, obj) for obj in objs]


def parse_uuid(value: str, label: str) -> uuid.UUID:
    try:
        return uuid.UUID(str(value).strip())
    except (ValueError, AttributeError):
        raise BadRequestError(f"{label} must be a valid UUID") from None


def clamp_limit(limit: int, maximum: int = 50) -> int:
    return max(1, min(int(limit), maximum))


async def run_tool(runtime: ToolRuntime[AgentContext], operation: Operation) -> str:
    """Run `operation(db, user_id)` in its own DB session and return a JSON string.

    Expected failures come back as "Error: ..." text so the model can recover or
    explain the problem to the user instead of crashing the whole agent run.
    """
    try:
        async with SessionLocal() as db:
            result = await operation(db, runtime.context.user_id)
        return to_json(result)
    except AppError as exc:
        return f"Error: {exc.detail}"
    except ValidationError as exc:
        problems = "; ".join(
            f"{'.'.join(str(part) for part in err['loc'])}: {err['msg']}"
            for err in exc.errors()
        )
        return f"Error: invalid input ({problems})"
    except Exception:  # noqa: BLE001 - never let a tool bug abort the agent loop
        logger.exception("Unexpected error in agent tool")
        return "Error: something went wrong while running this tool."
