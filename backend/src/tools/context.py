import uuid
from dataclasses import dataclass


@dataclass(frozen=True)
class AgentContext:
    """Per-request runtime context passed to the agent and visible to every tool.

    The user id comes from the verified JWT, never from model output, so a tool
    can only ever touch the authenticated user's data.
    """

    user_id: uuid.UUID
