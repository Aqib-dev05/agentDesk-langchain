import json
import uuid

from langchain_core.messages import ToolMessage

from conftest import SCRIPT, say, tool_call

API = "/api/v1"


async def _chat(client, headers, message, thread_id=None):
    body = {"message": message}
    if thread_id:
        body["thread_id"] = thread_id
    return await client.post(f"{API}/agent/chat", headers=headers, json=body)


async def _tool_messages(app, user_id, thread_id) -> list[ToolMessage]:
    config = {"configurable": {"thread_id": f"{user_id}:{thread_id}"}}
    state = await app.state.agent.aget_state(config)
    return [m for m in state.values["messages"] if isinstance(m, ToolMessage)]


async def test_chat_requires_auth(client):
    res = await client.post(f"{API}/agent/chat", json={"message": "hi"})
    assert res.status_code == 401


async def test_plain_reply_creates_thread(client, user):
    SCRIPT.extend([say("Hello! How can I help?")])
    res = await _chat(client, user["headers"], "hi")
    assert res.status_code == 200
    body = res.json()
    assert body["reply"] == "Hello! How can I help?"
    uuid.UUID(body["thread_id"])


async def test_agent_creates_task_through_tool(client, app, user):
    SCRIPT.extend(
        [
            tool_call("create_task", title="Buy milk", priority="high"),
            say("Done, I added 'Buy milk'."),
        ]
    )
    res = await _chat(client, user["headers"], "remind me to buy milk")
    assert res.status_code == 200
    assert "Buy milk" in res.json()["reply"]

    tasks = await client.get(f"{API}/tasks/", headers=user["headers"])
    assert [(t["title"], t["priority"], t["user_id"]) for t in tasks.json()] == [
        ("Buy milk", "high", user["id"])
    ]


async def test_tools_only_touch_the_callers_data(client, user, other_user):
    # Even if the model asks for someone else's task id, scoping is by JWT user.
    victim = (
        await client.post(
            f"{API}/tasks/", headers=other_user["headers"], json={"title": "Not yours"}
        )
    ).json()
    SCRIPT.extend(
        [
            tool_call("update_task", task_id=victim["id"], status="done"),
            tool_call("list_tasks"),
            say("ok"),
        ]
    )
    res = await _chat(client, user["headers"], "complete that task")
    assert res.status_code == 200

    still = await client.get(f"{API}/tasks/{victim['id']}", headers=other_user["headers"])
    assert still.json()["status"] == "pending"


async def test_tool_errors_are_returned_to_the_model_not_raised(client, app, user):
    SCRIPT.extend(
        [
            tool_call("update_task", task_id="not-a-uuid", status="done"),
            tool_call("update_task", task_id=str(uuid.uuid4()), status="done"),
            tool_call("create_task", title="x", due_at="not a date"),
            say("Sorry, that didn't work."),
        ]
    )
    res = await _chat(client, user["headers"], "do things")
    assert res.status_code == 200
    thread_id = res.json()["thread_id"]

    outputs = [m.content for m in await _tool_messages(app, user["id"], thread_id)]
    assert len(outputs) == 3
    assert all(str(o).startswith("Error:") for o in outputs), outputs


async def test_history_and_continuing_a_thread(client, user):
    SCRIPT.extend([say("First answer")])
    first = (await _chat(client, user["headers"], "first question")).json()

    SCRIPT.extend([say("Second answer")])
    second = await _chat(client, user["headers"], "second question", first["thread_id"])
    assert second.json()["thread_id"] == first["thread_id"]

    hist = await client.get(f"{API}/agent/threads/{first['thread_id']}", headers=user["headers"])
    assert hist.status_code == 200
    assert [(m["role"], m["content"]) for m in hist.json()["messages"]] == [
        ("user", "first question"),
        ("assistant", "First answer"),
        ("user", "second question"),
        ("assistant", "Second answer"),
    ]


async def test_threads_are_private_to_their_owner(client, user, other_user):
    SCRIPT.extend([say("secret reply")])
    thread = (await _chat(client, user["headers"], "my secret")).json()["thread_id"]

    peek = await client.get(f"{API}/agent/threads/{thread}", headers=other_user["headers"])
    assert peek.status_code == 404

    # Writing to a guessed thread id starts a separate, empty conversation.
    SCRIPT.extend([say("fresh start")])
    hijack = await _chat(client, other_user["headers"], "hello", thread)
    assert hijack.status_code == 200
    mine = await client.get(f"{API}/agent/threads/{thread}", headers=user["headers"])
    assert [m["content"] for m in mine.json()["messages"]] == ["my secret", "secret reply"]

    # Deleting someone else's thread id must not remove the owner's history.
    await client.delete(f"{API}/agent/threads/{thread}", headers=other_user["headers"])
    still = await client.get(f"{API}/agent/threads/{thread}", headers=user["headers"])
    assert still.status_code == 200


async def test_delete_thread(client, user):
    SCRIPT.extend([say("bye")])
    thread = (await _chat(client, user["headers"], "hi")).json()["thread_id"]
    assert (
        await client.delete(f"{API}/agent/threads/{thread}", headers=user["headers"])
    ).status_code == 204
    gone = await client.get(f"{API}/agent/threads/{thread}", headers=user["headers"])
    assert gone.status_code == 404


async def test_long_term_memory_spans_threads_and_is_per_user(client, app, user, other_user):
    SCRIPT.extend(
        [tool_call("save_memory", content="Prefers morning meetings"), say("Noted.")]
    )
    assert (await _chat(client, user["headers"], "I like mornings")).status_code == 200

    # New thread, same user: memory is available.
    SCRIPT.extend([tool_call("recall_memories", query="meetings"), say("You like mornings.")])
    res = await _chat(client, user["headers"], "what do I like?")
    recalled = (await _tool_messages(app, user["id"], res.json()["thread_id"]))[0].content
    assert "Prefers morning meetings" in str(recalled)

    # Different user: nothing leaks.
    SCRIPT.extend([tool_call("recall_memories"), say("Nothing yet.")])
    res = await _chat(client, other_user["headers"], "what do I like?")
    leaked = (await _tool_messages(app, other_user["id"], res.json()["thread_id"]))[0].content
    assert json.loads(leaked) == []


async def test_model_failure_is_a_502_without_leaking_details(client, user):
    # Empty script -> the fake provider raises.
    res = await _chat(client, user["headers"], "hi")
    assert res.status_code == 502
    assert "IndexError" not in res.text and "popleft" not in res.text


async def test_runaway_tool_loop_is_capped(client, user):
    from config import settings

    SCRIPT.extend([tool_call("get_current_datetime") for _ in range(settings.agent_max_model_calls + 5)])
    res = await _chat(client, user["headers"], "loop forever")
    assert res.status_code == 200
    # The limiter stopped the run well before consuming the whole script.
    assert len(SCRIPT) >= 4


async def test_agent_disabled_returns_503(client, app, user):
    original = app.state.agent
    app.state.agent = None
    try:
        res = await _chat(client, user["headers"], "hi")
    finally:
        app.state.agent = original
    assert res.status_code == 503


async def test_chat_message_validation(client, user):
    empty = await _chat(client, user["headers"], "")
    too_long = await _chat(client, user["headers"], "x" * 4001)
    bad_thread = await client.post(
        f"{API}/agent/chat",
        headers=user["headers"],
        json={"message": "hi", "thread_id": "nope"},
    )
    assert empty.status_code == too_long.status_code == bad_thread.status_code == 422


async def test_health(client):
    res = await client.get("/health")
    assert res.json()["status"] == "ok"


# ---------------------------------------------------------------- delete tools


async def _make(client, headers, kind, **body):
    return (await client.post(f"{API}/{kind}/", headers=headers, json=body)).json()


async def _run_tools(client, app, user, *calls):
    SCRIPT.extend([*calls, say("done")])
    res = await _chat(client, user["headers"], "please clean up")
    assert res.status_code == 200
    msgs = await _tool_messages(app, user["id"], res.json()["thread_id"])
    return [m.content for m in msgs]


async def test_delete_tools_are_registered():
    from tools import ALL_TOOLS

    names = {t.name for t in ALL_TOOLS}
    assert {
        "delete_task", "delete_tasks",
        "delete_note", "delete_notes",
        "delete_project", "delete_projects",
    } <= names


async def test_delete_task_single(client, app, user):
    keep = await _make(client, user["headers"], "tasks", title="Keep me")
    gone = await _make(client, user["headers"], "tasks", title="Remove me")

    (out,) = await _run_tools(client, app, user, tool_call("delete_task", task_id=gone["id"]))
    assert json.loads(out) == {"deleted": True, "id": gone["id"], "title": "Remove me"}

    left = (await client.get(f"{API}/tasks/", headers=user["headers"])).json()
    assert [t["id"] for t in left] == [keep["id"]]


async def test_delete_tasks_bulk_reports_missing_and_foreign_ids(client, app, user, other_user):
    a = await _make(client, user["headers"], "tasks", title="A")
    b = await _make(client, user["headers"], "tasks", title="B")
    keep = await _make(client, user["headers"], "tasks", title="C")
    foreign = await _make(client, other_user["headers"], "tasks", title="Not yours")
    ghost = str(uuid.uuid4())

    (out,) = await _run_tools(
        client, app, user,
        # a is listed twice on purpose: duplicates must collapse.
        tool_call("delete_tasks", task_ids=[a["id"], b["id"], a["id"], foreign["id"], ghost]),
    )
    result = json.loads(out)
    assert result["deleted_count"] == 2
    assert {d["title"] for d in result["deleted"]} == {"A", "B"}
    assert set(result["not_found"]) == {foreign["id"], ghost}

    left = (await client.get(f"{API}/tasks/", headers=user["headers"])).json()
    assert [t["id"] for t in left] == [keep["id"]]
    still = await client.get(f"{API}/tasks/{foreign['id']}", headers=other_user["headers"])
    assert still.status_code == 200


async def test_delete_notes_single_and_bulk(client, app, user, other_user):
    n1 = await _make(client, user["headers"], "notes", title="one", content="x")
    n2 = await _make(client, user["headers"], "notes", title="two", content="x")
    n3 = await _make(client, user["headers"], "notes", title="three", content="x")
    foreign = await _make(client, other_user["headers"], "notes", title="theirs", content="x")

    single, bulk = await _run_tools(
        client, app, user,
        tool_call("delete_note", note_id=n1["id"]),
        tool_call("delete_notes", note_ids=[n2["id"], n3["id"], foreign["id"]]),
    )
    assert json.loads(single)["title"] == "one"
    bulk = json.loads(bulk)
    assert bulk["deleted_count"] == 2 and bulk["not_found"] == [foreign["id"]]

    assert (await client.get(f"{API}/notes/", headers=user["headers"])).json() == []
    assert (await client.get(f"{API}/notes/{foreign['id']}", headers=other_user["headers"])).status_code == 200


async def test_delete_projects_keeps_their_tasks(client, app, user):
    p1 = await _make(client, user["headers"], "projects", name="P1")
    p2 = await _make(client, user["headers"], "projects", name="P2")
    p3 = await _make(client, user["headers"], "projects", name="P3")
    task = await _make(client, user["headers"], "tasks", title="Survivor", project_id=p1["id"])

    single, bulk = await _run_tools(
        client, app, user,
        tool_call("delete_project", project_id=p3["id"]),
        tool_call("delete_projects", project_ids=[p1["id"], p2["id"]]),
    )
    assert json.loads(single)["name"] == "P3"
    assert json.loads(bulk)["deleted_count"] == 2

    assert (await client.get(f"{API}/projects/", headers=user["headers"])).json() == []
    survivor = (await client.get(f"{API}/tasks/{task['id']}", headers=user["headers"])).json()
    assert survivor["project_id"] is None


async def test_delete_tools_reject_bad_input_without_deleting(client, app, user, other_user):
    t = await _make(client, user["headers"], "tasks", title="Safe")
    foreign = await _make(client, other_user["headers"], "tasks", title="Theirs")

    outputs = await _run_tools(
        client, app, user,
        tool_call("delete_tasks", task_ids=[]),
        tool_call("delete_tasks", task_ids=[t["id"], "not-a-uuid"]),
        tool_call("delete_tasks", task_ids=[str(uuid.uuid4()) for _ in range(51)]),
        tool_call("delete_task", task_id=str(uuid.uuid4())),
        tool_call("delete_task", task_id=foreign["id"]),
    )
    assert len(outputs) == 5
    assert all(str(o).startswith("Error:") for o in outputs), outputs

    left = (await client.get(f"{API}/tasks/", headers=user["headers"])).json()
    assert [x["id"] for x in left] == [t["id"]]
    assert (await client.get(f"{API}/tasks/{foreign['id']}", headers=other_user["headers"])).status_code == 200
