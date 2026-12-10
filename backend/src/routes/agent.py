from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from controllers import agent as agent_controller
from dependencies import CurrentUser, get_agent
from exceptions import NotFoundError
from models.schemas import ChatRequest, ChatResponse, ThreadHistory

router = APIRouter(prefix="/agent", tags=["Agent"])

Agent = Annotated[object, Depends(get_agent)]


@router.post("/chat", response_model=ChatResponse)
async def chat(payload: ChatRequest, user: CurrentUser, agent: Agent):
    """Send a message to the agent. Omit `thread_id` to start a new conversation."""
    thread_id, reply = await agent_controller.chat(
        agent, user.id, payload.message, payload.thread_id
    )
    return ChatResponse(thread_id=thread_id, reply=reply)


@router.get("/threads/{thread_id}", response_model=ThreadHistory)
async def get_thread(thread_id: UUID, user: CurrentUser, agent: Agent):
    messages = await agent_controller.get_history(agent, user.id, thread_id)
    if not messages:
        raise NotFoundError("Conversation not found")
    return ThreadHistory(thread_id=thread_id, messages=messages)


@router.delete("/threads/{thread_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_thread(thread_id: UUID, user: CurrentUser, agent: Agent):
    await agent_controller.delete_thread(agent, user.id, thread_id)
