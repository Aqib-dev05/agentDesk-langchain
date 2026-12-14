from typing import Literal

from langchain.tools import ToolRuntime, tool

from controllers import projects as project_controller
from models.schemas import ProjectCreate, ProjectRead, ProjectUpdate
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

ProjectStatusArg = Literal["active", "on_hold", "completed", "archived"]


@tool(parse_docstring=True)
async def create_project(
    runtime: ToolRuntime[AgentContext],
    name: str,
    description: str | None = None,
) -> str:
    """Create a new project for the user.

    Args:
        name: Project name.
        description: Optional project description.
    """

    async def op(db, user_id):
        payload = ProjectCreate(name=name, description=description)
        return dump(
            ProjectRead, await project_controller.create_project(db, user_id, payload)
        )

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def list_projects(
    runtime: ToolRuntime[AgentContext],
    status: ProjectStatusArg | None = None,
    limit: int = 20,
) -> str:
    """List the user's projects, newest first. Use this to find project ids.

    Args:
        status: Only return projects with this status.
        limit: Maximum number of projects to return (1-50).
    """

    async def op(db, user_id):
        projects = await project_controller.list_projects(
            db, user_id, status=status, limit=clamp_limit(limit)
        )
        return dump_many(ProjectRead, projects)

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def update_project(
    runtime: ToolRuntime[AgentContext],
    project_id: str,
    name: str | None = None,
    description: str | None = None,
    status: ProjectStatusArg | None = None,
) -> str:
    """Update an existing project. Only the fields you pass are changed.

    Args:
        project_id: Id of the project to update (get it from list_projects).
        name: New project name.
        description: New description.
        status: New status, e.g. "completed" or "archived".
    """

    async def op(db, user_id):
        changes = {
            key: value
            for key, value in {
                "name": name,
                "description": description,
                "status": status,
            }.items()
            if value is not None
        }
        project = await project_controller.update_project(
            db,
            user_id,
            parse_uuid(project_id, "project_id"),
            ProjectUpdate(**changes),
        )
        return dump(ProjectRead, project)

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def delete_project(
    runtime: ToolRuntime[AgentContext],
    project_id: str,
) -> str:
    """Permanently delete ONE project. This cannot be undone.
    The project's tasks are NOT deleted; they just stop belonging to a project.
    Only call this when the user clearly asked to delete this specific project.
    If more than one project could match, ask which one they mean first.

    Args:
        project_id: Id of the project to delete (get it from list_projects).
    """

    async def op(db, user_id):
        parsed = parse_uuid(project_id, "project_id")
        project = await project_controller.get_project(db, user_id, parsed)
        name = project.name
        await project_controller.delete_project(db, user_id, parsed)
        return {"deleted": True, "id": str(parsed), "name": name}

    return await run_tool(runtime, op)


@tool(parse_docstring=True)
async def delete_projects(
    runtime: ToolRuntime[AgentContext],
    project_ids: list[str],
) -> str:
    """Permanently delete SEVERAL projects in one call (max 50). This cannot be undone.
    Their tasks are NOT deleted; they just stop belonging to a project.
    Only call this when the user clearly asked to delete these projects. For a broad
    request like "delete all archived projects", first call list_projects, tell the
    user which projects will be removed and wait for their confirmation. Returns what
    was deleted and which ids were not found.

    Args:
        project_ids: Ids of the projects to delete (get them from list_projects).
    """

    async def op(db, user_id):
        ids = parse_uuid_list(project_ids, "project_ids")
        deleted = await project_controller.delete_projects(db, user_id, ids)
        return bulk_delete_result(ids, deleted, "name")

    return await run_tool(runtime, op)
