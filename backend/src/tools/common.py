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

# Upper bound for one bulk-delete call, so a single model mistake can't wipe everything.
MAX_BULK_DELETE = 50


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


def parse_uuid_list(values: list[str], label: str) -> list[uuid.UUID]:
    """Validate a list of ids: non-empty, at most MAX_BULK_DELETE, all valid UUIDs.

    Duplicates are dropped (order kept). One bad id rejects the whole call, so a
    half-understood request never deletes anything.
    """
    if not values:
        raise BadRequestError(f"{label} must contain at least one id")
    if len(values) > MAX_BULK_DELETE:
        raise BadRequestError(f"{label} can contain at most {MAX_BULK_DELETE} ids per call")
    parsed = [parse_uuid(value, label) for value in values]
    return list(dict.fromkeys(parsed))


def bulk_delete_result(
    requested: list[uuid.UUID],
    deleted: list[tuple[uuid.UUID, str]],
    label_key: str,
) -> dict[str, Any]:
    """Shape a bulk-delete outcome: what was removed and which ids matched nothing."""
    deleted_ids = {item_id for item_id, _ in deleted}
    return {
        "deleted_count": len(deleted),
        "deleted": [{"id": str(item_id), label_key: label} for item_id, label in deleted],
        "not_found": [str(item_id) for item_id in requested if item_id not in deleted_ids],
    }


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
