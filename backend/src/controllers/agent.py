import logging
import uuid

from langchain_core.messages import AIMessage, HumanMessage

from exceptions import UpstreamError
from models.schemas import ChatMessage
from tools import AgentContext

logger = logging.getLogger("agentdesk.chat")

EMPTY_REPLY = "I wasn't able to produce a response. Please try again."


def thread_key(user_id: uuid.UUID, thread_id: uuid.UUID) -> str:
    # Prefixing with the user id means a user can never read or write another
    # user's conversation, even by guessing a thread id.
    return f"{user_id}:{thread_id}"


def _config(user_id: uuid.UUID, thread_id: uuid.UUID) -> dict:
    return {"configurable": {"thread_id": thread_key(user_id, thread_id)}}


async def chat(
    agent, user_id: uuid.UUID, message: str, thread_id: uuid.UUID | None
) -> tuple[uuid.UUID, str]:
    thread_id = thread_id or uuid.uuid4()
    try:
        result = await agent.ainvoke(
            {"messages": [{"role": "user", "content": message}]},
            config=_config(user_id, thread_id),
            context=AgentContext(user_id=user_id),
        )
    except Exception as exc:
        # Log details server-side; never leak provider errors/keys to the client.
        logger.exception("Agent run failed")
        raise UpstreamError("The AI model request failed. Please try again.") from exc

    reply = ""
    for msg in reversed(result["messages"]):
        if isinstance(msg, AIMessage) and str(msg.text).strip():
            reply = str(msg.text).strip()
            break
    return thread_id, reply or EMPTY_REPLY


async def get_history(
    agent, user_id: uuid.UUID, thread_id: uuid.UUID
) -> list[ChatMessage]:
    state = await agent.aget_state(_config(user_id, thread_id))
    history: list[ChatMessage] = []
    for msg in state.values.get("messages", []):
        text = str(msg.text).strip()
        if not text:
            continue  # tool calls / tool results have no user-facing text
        if isinstance(msg, HumanMessage):
            history.append(ChatMessage(role="user", content=text))
        elif isinstance(msg, AIMessage):
            history.append(ChatMessage(role="assistant", content=text))
    return history


async def delete_thread(agent, user_id: uuid.UUID, thread_id: uuid.UUID) -> None:
    await agent.checkpointer.adelete_thread(thread_key(user_id, thread_id))
