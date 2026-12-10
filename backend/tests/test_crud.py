import uuid

import pytest

API = "/api/v1"


async def _mk(client, headers, path, **body):
    res = await client.post(f"{API}/{path}/", headers=headers, json=body)
    assert res.status_code == 201, res.text
    return res.json()


@pytest.mark.parametrize("path", ["projects", "tasks", "notes"])
async def test_collections_require_auth(client, path):
    assert (await client.get(f"{API}/{path}/")).status_code == 401
    assert (await client.post(f"{API}/{path}/", json={})).status_code == 401


async def test_project_crud(client, user):
    h = user["headers"]
    project = await _mk(client, h, "projects", name="  Website  ", description="v2")
    assert project["name"] == "Website"
    assert project["status"] == "active"
    assert project["user_id"] == user["id"]

    got = await client.get(f"{API}/projects/{project['id']}", headers=h)
    assert got.status_code == 200

    patched = await client.patch(
        f"{API}/projects/{project['id']}", headers=h, json={"status": "archived"}
    )
    assert patched.json()["status"] == "archived"
    assert patched.json()["name"] == "Website"

    archived = await client.get(f"{API}/projects/?status=archived", headers=h)
    active = await client.get(f"{API}/projects/?status=active", headers=h)
    assert [p["id"] for p in archived.json()] == [project["id"]]
    assert active.json() == []

    assert (await client.delete(f"{API}/projects/{project['id']}", headers=h)).status_code == 204
    assert (await client.get(f"{API}/projects/{project['id']}", headers=h)).status_code == 404


async def test_task_crud_and_filters(client, user):
    h = user["headers"]
    project = await _mk(client, h, "projects", name="P")
    t1 = await _mk(
        client, h, "tasks", title="High one", priority="high", project_id=project["id"]
    )
    t2 = await _mk(client, h, "tasks", title="Low one", priority="low")
    assert t1["status"] == "pending"

    done = await client.patch(f"{API}/tasks/{t1['id']}", headers=h, json={"status": "done"})
    assert done.json()["status"] == "done"

    by_status = await client.get(f"{API}/tasks/?status=done", headers=h)
    by_priority = await client.get(f"{API}/tasks/?priority=low", headers=h)
    by_project = await client.get(f"{API}/tasks/?project_id={project['id']}", headers=h)
    assert [t["id"] for t in by_status.json()] == [t1["id"]]
    assert [t["id"] for t in by_priority.json()] == [t2["id"]]
    assert [t["id"] for t in by_project.json()] == [t1["id"]]

    # Clearing nullable fields works; clearing required ones is rejected.
    cleared = await client.patch(
        f"{API}/tasks/{t1['id']}", headers=h, json={"project_id": None}
    )
    assert cleared.status_code == 200 and cleared.json()["project_id"] is None
    null_title = await client.patch(f"{API}/tasks/{t1['id']}", headers=h, json={"title": None})
    assert null_title.status_code == 422

    assert (await client.delete(f"{API}/tasks/{t2['id']}", headers=h)).status_code == 204


async def test_task_validation(client, user):
    h = user["headers"]
    bad_priority = await client.post(
        f"{API}/tasks/", headers=h, json={"title": "x", "priority": "urgent"}
    )
    empty_title = await client.post(f"{API}/tasks/", headers=h, json={"title": ""})
    bad_status = await client.post(
        f"{API}/tasks/", headers=h, json={"title": "x", "status": "done"}
    )  # status is not settable on create; extra field is ignored -> still pending
    assert bad_priority.status_code == 422
    assert empty_title.status_code == 422
    assert bad_status.status_code == 201 and bad_status.json()["status"] == "pending"

    unknown = await client.patch(
        f"{API}/tasks/{uuid.uuid4()}", headers=h, json={"user_id": str(uuid.uuid4())}
    )
    assert unknown.status_code == 422


async def test_naive_due_date_is_stored_as_utc(client, user):
    task = await _mk(client, user["headers"], "tasks", title="d", due_at="2027-01-01T09:00:00")
    assert task["due_at"].startswith("2027-01-01T09:00:00")
    assert task["due_at"].endswith(("Z", "+00:00"))


async def test_deleting_project_keeps_tasks(client, user):
    h = user["headers"]
    project = await _mk(client, h, "projects", name="Temp")
    task = await _mk(client, h, "tasks", title="Survivor", project_id=project["id"])
    await client.delete(f"{API}/projects/{project['id']}", headers=h)

    res = await client.get(f"{API}/tasks/{task['id']}", headers=h)
    assert res.status_code == 200
    assert res.json()["project_id"] is None


async def test_note_crud_and_search(client, user):
    h = user["headers"]
    n1 = await _mk(client, h, "notes", title="Groceries", content="milk and eggs")
    await _mk(client, h, "notes", title="Ideas", content="100% battery life")

    by_content = await client.get(f"{API}/notes/?search=EGGS", headers=h)
    assert [n["id"] for n in by_content.json()] == [n1["id"]]

    # '%' is a literal, not a wildcard.
    percent = await client.get(f"{API}/notes/", headers=h, params={"search": "%"})
    assert [n["title"] for n in percent.json()] == ["Ideas"]

    upd = await client.patch(f"{API}/notes/{n1['id']}", headers=h, json={"content": "milk"})
    assert upd.json()["content"] == "milk"
    assert (await client.delete(f"{API}/notes/{n1['id']}", headers=h)).status_code == 204
    assert (await client.get(f"{API}/notes/{n1['id']}", headers=h)).status_code == 404


async def test_pagination_bounds(client, user):
    h = user["headers"]
    for i in range(3):
        await _mk(client, h, "notes", title=f"n{i}", content="c")
    page = await client.get(f"{API}/notes/?limit=2&offset=0", headers=h)
    rest = await client.get(f"{API}/notes/?limit=2&offset=2", headers=h)
    assert len(page.json()) == 2 and len(rest.json()) == 1
    assert (await client.get(f"{API}/notes/?limit=0", headers=h)).status_code == 422
    assert (await client.get(f"{API}/notes/?limit=101", headers=h)).status_code == 422


async def test_users_cannot_touch_each_others_data(client, user, other_user):
    a, b = user["headers"], other_user["headers"]
    project = await _mk(client, a, "projects", name="Private")
    task = await _mk(client, a, "tasks", title="Private task")
    note = await _mk(client, a, "notes", title="Private note", content="secret")

    for kind, obj in (("projects", project), ("tasks", task), ("notes", note)):
        url = f"{API}/{kind}/{obj['id']}"
        assert (await client.get(url, headers=b)).status_code == 404
        assert (await client.patch(url, headers=b, json={})).status_code == 404
        assert (await client.delete(url, headers=b)).status_code == 404
        # ...and the owner's data is untouched.
        assert (await client.get(url, headers=a)).status_code == 200

    # Lists never include other users' rows.
    for kind in ("projects", "tasks", "notes"):
        assert (await client.get(f"{API}/{kind}/", headers=b)).json() == []

    # Cannot attach own task to someone else's project, on create or update.
    steal_create = await client.post(
        f"{API}/tasks/", headers=b, json={"title": "x", "project_id": project["id"]}
    )
    mine = await _mk(client, b, "tasks", title="mine")
    steal_update = await client.patch(
        f"{API}/tasks/{mine['id']}", headers=b, json={"project_id": project["id"]}
    )
    assert steal_create.status_code == 404
    assert steal_update.status_code == 404


async def test_bad_uuid_path_is_422(client, user):
    res = await client.get(f"{API}/tasks/not-a-uuid", headers=user["headers"])
    assert res.status_code == 422
