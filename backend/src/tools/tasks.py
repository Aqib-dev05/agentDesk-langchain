from typing import Literal

from langchain.tools import ToolRuntime, tool

from controllers import tasks as task_controller
from models.schemas import TaskCreate, TaskRead, TaskUpdate
from tools.common import (
    bulk_delete_result,
    clamp_limit,
    dump,
    dump_many,
    parse_uuid,
    parse_uuid_list,
    run_tool,
)
from tools.context import AgentContext


@tool(parse_docstring=True)
async def create_task(
    runtime: ToolRuntime[AgentContext],
    title: str,
    description: str | None = None,
    project_id: str | None = None,
    priority: Literal["low", "medium", "high"] = "medium",
    due_at: str | None = None,
) -> str:
    """Create a new task for the user.

    Args:
        title: Short task title.
        description: Optional longer details.
        project_id: Optional id of an existing project to attach the task to.
        priority: Task priority.
        due_at: Optional due date-time in ISO 8601 format, e.g. 2026-12-31T17:00:00+05:00.
    """

    async def op(db, user_id):
        payload = TaskCreate(
            title=title,
            description=description,
            project_id=parse_uuid(project_id, "project_id") if project_id else None,
            priority=priority,
            due_at=due_at,
        )
        return dump(TaskRead, await task_controller.create_task(db, user_id, payload))

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def list_tasks(
    runtime: ToolRuntime[AgentContext],
    status: Literal["pending", "in_progress", "done"] | None = None,
    priority: Literal["low", "medium", "high"] | None = None,
    project_id: str | None = None,
    limit: int = 20,
) -> str:
    """List the user's tasks, soonest due date first. Use this to find task ids.

    Args:
        status: Only return tasks with this status.
        priority: Only return tasks with this priority.
        project_id: Only return tasks that belong to this project.
        limit: Maximum number of tasks to return (1-50).
    """

    async def op(db, user_id):
        tasks = await task_controller.list_tasks(
            db,
            user_id,
            status=status,
            priority=priority,
            project_id=parse_uuid(project_id, "project_id") if project_id else None,
            limit=clamp_limit(limit),
        )
        return dump_many(TaskRead, tasks)

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def update_task(
    runtime: ToolRuntime[AgentContext],
    task_id: str,
    title: str | None = None,
    description: str | None = None,
    status: Literal["pending", "in_progress", "done"] | None = None,
    priority: Literal["low", "medium", "high"] | None = None,
    due_at: str | None = None,
    project_id: str | None = None,
) -> str:
    """Update fields of an existing task. Only the fields you pass are changed.

    Args:
        task_id: Id of the task to update (get it from list_tasks).
        title: New title.
        description: New description.
        status: New status. Use "done" to mark the task complete.
        priority: New priority.
        due_at: New due date-time in ISO 8601 format.
        project_id: Move the task to this project.
    """

    async def op(db, user_id):
        changes = {
            key: value
            for key, value in {
                "title": title,
                "description": description,
                "status": status,
                "priority": priority,
                "due_at": due_at,
                "project_id": parse_uuid(project_id, "project_id") if project_id else None,
            }.items()
            if value is not None
        }
        payload = TaskUpdate(**changes)
        task = await task_controller.update_task(
            db, user_id, parse_uuid(task_id, "task_id"), payload
        )
        return dump(TaskRead, task)

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def delete_task(
    runtime: ToolRuntime[AgentContext],
    task_id: str,
) -> str:
    """Permanently delete ONE task. This cannot be undone.
    Only call this when the user clearly asked to delete this specific task.
    If more than one task could match, ask which one they mean first.

    Args:
        task_id: Id of the task to delete (get it from list_tasks).
    """

    async def op(db, user_id):
        parsed = parse_uuid(task_id, "task_id")
        task = await task_controller.get_task(db, user_id, parsed)
        title = task.title
        await task_controller.delete_task(db, user_id, parsed)
        return {"deleted": True, "id": str(parsed), "title": title}

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def delete_tasks(
    runtime: ToolRuntime[AgentContext],
    task_ids: list[str],
) -> str:
    """Permanently delete SEVERAL tasks in one call (max 50). This cannot be undone.
    Only call this when the user clearly asked to delete these tasks. For a broad
    request like "delete all done tasks", first call list_tasks, tell the user which
    tasks will be removed and wait for their confirmation. Returns what was deleted
    and which ids were not found.

    Args:
        task_ids: Ids of the tasks to delete (get them from list_tasks).
    """

    async def op(db, user_id):
        ids = parse_uuid_list(task_ids, "task_ids")
        deleted = await task_controller.delete_tasks(db, user_id, ids)
        return bulk_delete_result(ids, deleted, "title")

    return await run_tool(runtime, op)
