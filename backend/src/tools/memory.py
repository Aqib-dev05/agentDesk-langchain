import uuid

from langchain.tools import ToolRuntime, tool

from tools.common import clamp_limit, to_json
from tools.context import AgentContext

MAX_MEMORY_CHARS = 1000
NAMESPACE_ROOT = "memories"


def _namespace(runtime: ToolRuntime[AgentContext]) -> tuple[str, str]:
    # One namespace per user: memories can never leak across accounts.
    return (NAMESPACE_ROOT, str(runtime.context.user_id))


@tool(parse_docstring=True)
async def save_memory(runtime: ToolRuntime[AgentContext], content: str) -> str:
    """Remember a durable fact or preference about the user for future conversations
    (e.g. "prefers tasks grouped by project", "works Monday to Friday"). Do not store
    secrets, passwords or one-off details.

    Args:
        content: The fact to remember, written as one short self-contained sentence.
    """
    store = runtime.store
    if store is None:
        return "Error: long-term memory is not available."

    text = content.strip()
    if not text:
        return "Error: content must not be empty."

    key = uuid.uuid4().hex
    await store.aput(_namespace(runtime), key, {"text": text[:MAX_MEMORY_CHARS]})
    return to_json({"saved": True, "id": key})


@tool(parse_docstring=True)
async def recall_memories(
    runtime: ToolRuntime[AgentContext],
    query: str | None = None,
    limit: int = 10,
) -> str:
    """Look up things previously remembered about the user. Call without a query to
    list everything remembered.

    Args:
        query: Optional text to filter memories by.
        limit: Maximum number of memories to return (1-50).
    """
    store = runtime.store
    if store is None:
        return "Error: long-term memory is not available."

    items = await store.asearch(_namespace(runtime), limit=200)
    needle = (query or "").strip().lower()
    memories = [
        {"id": item.key, "text": item.value.get("text", "")}
        for item in items
        if not needle or needle in item.value.get("text", "").lower()
    ]
    return to_json(memories[: clamp_limit(limit)])
