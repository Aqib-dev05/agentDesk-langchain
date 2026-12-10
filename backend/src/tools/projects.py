from typing import Literal

from langchain.tools import ToolRuntime, tool

from controllers import projects as project_controller
from models.schemas import ProjectCreate, ProjectRead, ProjectUpdate
from tools.common import clamp_limit, dump, dump_many, parse_uuid, run_tool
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
