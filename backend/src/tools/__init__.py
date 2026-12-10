"""Tools the AgentDesk agent can call.

Deliberately no delete tools: destructive actions stay behind the authenticated
REST API until human-in-the-loop approval is added.
"""

from tools.context import AgentContext
from tools.memory import recall_memories, save_memory
from tools.notes import create_note, search_notes, update_note
from tools.projects import create_project, list_projects, update_project
from tools.tasks import create_task, list_tasks, update_task
from tools.utility import get_current_datetime

ALL_TOOLS = [
    get_current_datetime,
    create_task,
    list_tasks,
    update_task,
    create_project,
    list_projects,
    update_project,
    create_note,
    search_notes,
    update_note,
    save_memory,
    recall_memories,
]

__all__ = ["ALL_TOOLS", "AgentContext"]
