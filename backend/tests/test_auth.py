from datetime import datetime, timedelta, timezone

import jwt

from config import settings
from conftest import make_user


def _forge(claims: dict, secret: str | None = None, alg: str = "HS256") -> str:
    return jwt.encode(claims, secret or settings.jwt_secret, algorithm=alg)


def _claims(user_id: str, token_type: str = "access", **overrides) -> dict:
    now = datetime.now(timezone.utc)
    base = {
        "sub": user_id,
        "type": token_type,
        "ver": 0,
        "iat": now,
        "exp": now + timedelta(minutes=5),
    }
    return {**base, **overrides}


async def test_register_and_me(client, user):
    res = await client.get("/api/v1/users/me", headers=user["headers"])
    assert res.status_code == 200
    body = res.json()
    assert body["email"] == user["email"]
    assert body["role"] == "user"
    assert "password" not in body and "password_hash" not in body


async def test_register_duplicate_email_is_409_case_insensitive(client, user):
    res = await client.post(
        "/api/v1/auth/register",
        json={
            "email": user["email"].upper(),
            "password": "another-pass-1",
            "display_name": "Dup",
        },
    )
    assert res.status_code == 409


async def test_register_validation(client):
    short = await client.post(
        "/api/v1/auth/register",
        json={"email": "a@example.com", "password": "short", "display_name": "A"},
    )
    bad_email = await client.post(
        "/api/v1/auth/register",
        json={"email": "not-an-email", "password": "long-enough-1", "display_name": "A"},
    )
    assert short.status_code == 422
    assert bad_email.status_code == 422


async def test_register_cannot_choose_role(client):
    res = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "role-try@example.com",
            "password": "long-enough-1",
            "display_name": "Sneaky",
            "role": "admin",
        },
    )
    assert res.status_code == 201
    assert res.json()["role"] == "user"


async def test_login_email_is_case_insensitive(client, user):
    res = await client.post(
        "/api/v1/auth/login",
        json={"email": user["email"].upper(), "password": user["password"]},
    )
    assert res.status_code == 200


async def test_login_failures_are_indistinguishable(client, user):
    wrong_pw = await client.post(
        "/api/v1/auth/login", json={"email": user["email"], "password": "nope-nope-1"}
    )
    unknown = await client.post(
        "/api/v1/auth/login",
        json={"email": "ghost@example.com", "password": "nope-nope-1"},
    )
    assert wrong_pw.status_code == unknown.status_code == 401
    assert wrong_pw.json() == unknown.json()


async def test_long_passwords_work(client):
    # bcrypt alone would truncate/reject >72 bytes; we pre-hash.
    password = "p" * 120
    u = await make_user(client, password=password)
    bad = await client.post(
        "/api/v1/auth/login",
        json={"email": u["email"], "password": "p" * 119 + "q"},
    )
    assert bad.status_code == 401


async def test_missing_and_garbage_tokens_are_401(client):
    none = await client.get("/api/v1/users/me")
    garbage = await client.get(
        "/api/v1/users/me", headers={"Authorization": "Bearer not.a.jwt"}
    )
    assert none.status_code == 401
    assert none.headers["www-authenticate"] == "Bearer"
    assert garbage.status_code == 401


async def test_token_type_confusion_is_rejected(client, user):
    refresh_as_access = await client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {user['tokens']['refresh_token']}"},
    )
    access_as_refresh = await client.post(
        "/api/v1/auth/refresh", json={"refresh_token": user["tokens"]["access_token"]}
    )
    assert refresh_as_access.status_code == 401
    assert access_as_refresh.status_code == 401


async def test_expired_token_is_rejected(client, user):
    now = datetime.now(timezone.utc)
    token = _forge(_claims(user["id"], exp=now - timedelta(seconds=5)))
    res = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401


async def test_wrong_secret_and_alg_none_are_rejected(client, user):
    wrong_secret = _forge(_claims(user["id"]), secret="x" * 40)
    unsigned = jwt.encode(_claims(user["id"]), key=None, algorithm="none")
    for token in (wrong_secret, unsigned):
        res = await client.get(
            "/api/v1/users/me", headers={"Authorization": f"Bearer {token}"}
        )
        assert res.status_code == 401


async def test_token_missing_required_claim_is_rejected(client, user):
    claims = _claims(user["id"])
    del claims["ver"]
    res = await client.get(
        "/api/v1/users/me", headers={"Authorization": f"Bearer {_forge(claims)}"}
    )
    assert res.status_code == 401


async def test_refresh_returns_working_tokens(client, user):
    res = await client.post(
        "/api/v1/auth/refresh", json={"refresh_token": user["tokens"]["refresh_token"]}
    )
    assert res.status_code == 200
    new_access = res.json()["access_token"]
    me = await client.get(
        "/api/v1/users/me", headers={"Authorization": f"Bearer {new_access}"}
    )
    assert me.status_code == 200


async def test_logout_revokes_all_tokens(client, user):
    out = await client.post("/api/v1/auth/logout", headers=user["headers"])
    assert out.status_code == 204

    me = await client.get("/api/v1/users/me", headers=user["headers"])
    refresh = await client.post(
        "/api/v1/auth/refresh", json={"refresh_token": user["tokens"]["refresh_token"]}
    )
    assert me.status_code == 401
    assert refresh.status_code == 401

    # Logging in again works.
    again = await client.post(
        "/api/v1/auth/login", json={"email": user["email"], "password": user["password"]}
    )
    assert again.status_code == 200


async def test_change_password_rotates_sessions(client, user):
    wrong = await client.post(
        "/api/v1/users/me/password",
        headers=user["headers"],
        json={"current_password": "wrong-wrong-1", "new_password": "brand-new-pass-1"},
    )
    assert wrong.status_code == 401

    ok = await client.post(
        "/api/v1/users/me/password",
        headers=user["headers"],
        json={
            "current_password": user["password"],
            "new_password": "brand-new-pass-1",
        },
    )
    assert ok.status_code == 200
    fresh = {"Authorization": f"Bearer {ok.json()['access_token']}"}

    old = await client.get("/api/v1/users/me", headers=user["headers"])
    new = await client.get("/api/v1/users/me", headers=fresh)
    assert old.status_code == 401
    assert new.status_code == 200

    old_login = await client.post(
        "/api/v1/auth/login", json={"email": user["email"], "password": user["password"]}
    )
    new_login = await client.post(
        "/api/v1/auth/login",
        json={"email": user["email"], "password": "brand-new-pass-1"},
    )
    assert old_login.status_code == 401
    assert new_login.status_code == 200


async def test_update_profile(client, user):
    res = await client.patch(
        "/api/v1/users/me", headers=user["headers"], json={"display_name": "  New Name "}
    )
    assert res.status_code == 200
    assert res.json()["display_name"] == "New Name"

    null = await client.patch(
        "/api/v1/users/me", headers=user["headers"], json={"display_name": None}
    )
    role = await client.patch(
        "/api/v1/users/me", headers=user["headers"], json={"role": "admin"}
    )
    assert null.status_code == 422
    assert role.status_code == 422


async def test_delete_account_removes_access_and_data(client):
    u = await make_user(client)
    await client.post(
        "/api/v1/notes/", headers=u["headers"], json={"title": "t", "content": "c"}
    )
    res = await client.delete("/api/v1/users/me", headers=u["headers"])
    assert res.status_code == 204

    me = await client.get("/api/v1/users/me", headers=u["headers"])
    login = await client.post(
        "/api/v1/auth/login", json={"email": u["email"], "password": u["password"]}
    )
    assert me.status_code == 401
    assert login.status_code == 401
