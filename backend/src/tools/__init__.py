"""Tools the AgentDesk agent can call.

Delete tools come in pairs per entity: a single-item version (`delete_task`) and a
bulk version (`delete_tasks`, max 50 ids). Both are scoped to the authenticated
user, and the system prompt requires explicit user intent (and confirmation for
bulk or ambiguous requests) before they are used.
"""

from tools.context import AgentContext
from tools.memory import recall_memories, save_memory
from tools.notes import create_note, delete_note, delete_notes, search_notes, update_note
from tools.projects import (
    create_project,
    delete_project,
    delete_projects,
    list_projects,
    update_project,
)
from tools.tasks import create_task, delete_task, delete_tasks, list_tasks, update_task
from tools.utility import get_current_datetime

ALL_TOOLS = [
    get_current_datetime,
    create_task,
    list_tasks,
    update_task,
    delete_task,
    delete_tasks,
    create_project,
    list_projects,
    update_project,
    delete_project,
    delete_projects,
    create_note,
    search_notes,
    update_note,
    delete_note,
    delete_notes,
    save_memory,
    recall_memories,
]

__all__ = ["ALL_TOOLS", "AgentContext"]
