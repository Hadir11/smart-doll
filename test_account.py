"""Tests of the parent account routes (GET/PUT /me, /me/email, /me/password, /me/avatar).

Self-contained: json-server is replaced by a tiny in-memory fake (httpx.MockTransport) that only knows the
`parents` table, and the voice module (audio/LLM libraries) is stubbed. Run with:  pytest test_account.py
"""
import json
import os
import sys
import types

os.environ.setdefault("JWT_SECRET", "test-secret")
sys.modules.setdefault("voice", types.ModuleType("voice"))

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import db
from auth import hash_pw, make_token
from routes import router

PHOTO = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBD"


class FakeJsonServer:
    """GET/POST/PATCH on /parents, like json-server."""

    def __init__(self):
        self.rows = [
            {"id": 1, "email": "salma@smartdoll.com", "password_hash": hash_pw("secret1"), "created_at": "2026-11-27"},
            {"id": 2, "email": "other@smartdoll.com", "password_hash": hash_pw("secret2"), "created_at": "2026-11-28"},
        ]

    def __call__(self, req: httpx.Request) -> httpx.Response:
        parts = req.url.path.strip("/").split("/")
        assert parts[0] == "parents"
        if req.method == "GET" and len(parts) == 1:
            rows = [r for r in self.rows if all(str(r.get(k)) == v for k, v in req.url.params.items() if not k.startswith("_"))]
            return httpx.Response(200, json=rows)
        row = next((r for r in self.rows if str(r["id"]) == parts[1]), None)
        if row is None:
            return httpx.Response(404, json={})
        if req.method == "PATCH":
            row.update(json.loads(req.content))
        return httpx.Response(200, json=row)


@pytest.fixture()
def api(monkeypatch):
    fake = FakeJsonServer()
    monkeypatch.setattr(db, "client", httpx.Client(base_url="http://fake", transport=httpx.MockTransport(fake)))
    app = FastAPI()
    app.include_router(router)
    client = TestClient(app)
    client.headers["Authorization"] = f"Bearer {make_token(1)}"
    client.fake = fake
    return client


def test_get_me_never_exposes_the_password_hash(api):
    body = api.get("/me").json()
    assert body == {"id": 1, "email": "salma@smartdoll.com", "name": None, "phone": None, "avatar": None, "created_at": "2026-11-27",
                    "doll_name": None, "doll_name_asked": True}


def test_me_requires_a_token():
    app = FastAPI()
    app.include_router(router)
    assert TestClient(app).get("/me").status_code in (401, 403)


def test_update_profile_trims_and_clears(api):
    r = api.put("/me", json={"name": "  Salma Ben Ali ", "phone": "+216 20 123 456"})
    assert r.status_code == 200 and r.json()["name"] == "Salma Ben Ali" and r.json()["phone"] == "+216 20 123 456"
    r = api.put("/me", json={"name": "", "phone": ""})
    assert r.json()["name"] is None and r.json()["phone"] is None


@pytest.mark.parametrize("phone", ["abc", "12345", "+216 20 12x 456", "1" * 16])
def test_invalid_phone_is_refused(api, phone):
    assert api.put("/me", json={"name": "S", "phone": phone}).status_code == 422


def test_change_email_needs_the_right_password(api):
    r = api.put("/me/email", json={"email": "new@smartdoll.com", "current_password": "wrong"})
    assert r.status_code == 400   # not 401/403: the web app would log the user out
    assert api.get("/me").json()["email"] == "salma@smartdoll.com"
    r = api.put("/me/email", json={"email": "  NEW@SmartDoll.com ", "current_password": "secret1"})
    assert r.status_code == 200 and r.json()["email"] == "new@smartdoll.com"


def test_change_email_refuses_an_email_already_used(api):
    r = api.put("/me/email", json={"email": "other@smartdoll.com", "current_password": "secret1"})
    assert r.status_code == 409


def test_keeping_the_same_email_is_allowed(api):
    r = api.put("/me/email", json={"email": "salma@smartdoll.com", "current_password": "secret1"})
    assert r.status_code == 200


def test_change_password(api):
    assert api.put("/me/password", json={"current_password": "nope", "new_password": "brandnew"}).status_code == 400
    assert api.put("/me/password", json={"current_password": "secret1", "new_password": "123"}).status_code == 422
    assert api.put("/me/password", json={"current_password": "secret1", "new_password": "é" * 40}).status_code == 422   # > 72 bytes
    assert api.put("/me/password", json={"current_password": "secret1", "new_password": "brandnew"}).status_code == 200
    from auth import check_pw
    assert check_pw("brandnew", api.fake.rows[0]["password_hash"])
    assert not check_pw("secret1", api.fake.rows[0]["password_hash"])


def test_avatar_set_and_remove(api):
    assert api.put("/me/avatar", json={"avatar": PHOTO}).json()["avatar"] == PHOTO
    assert api.put("/me/avatar", json={"avatar": None}).json()["avatar"] is None


@pytest.mark.parametrize("avatar", ["http://evil.example/x.jpg", "data:text/html;base64,PHNjcmlwdD4=", "data:image/jpeg;base64,", PHOTO + "<script>", "data:image/jpeg;base64," + "A" * 200_001])
def test_avatar_only_accepts_a_small_jpeg_data_url(api, avatar):
    assert api.put("/me/avatar", json={"avatar": avatar}).status_code == 422


def test_doll_name_set_trim_and_clear(api):
    r = api.put("/me/doll-name", json={"name": "  Luna   la  poupée "})
    assert r.status_code == 200 and r.json()["doll_name"] == "Luna la poupée" and r.json()["doll_name_asked"] is True
    r = api.put("/me/doll-name", json={"name": ""})
    assert r.json()["doll_name"] is None   # back to the default "Smart Doll"


def test_skipping_the_doll_name_marks_the_parent_as_asked(api):
    api.fake.rows[0]["doll_name_asked"] = False          # a freshly registered parent
    assert api.get("/me").json()["doll_name_asked"] is False
    r = api.put("/me/doll-name", json={"name": None})    # « Plus tard »
    assert r.status_code == 200 and r.json()["doll_name"] is None and r.json()["doll_name_asked"] is True


def test_doll_name_is_limited_to_30_characters(api):
    assert api.put("/me/doll-name", json={"name": "L" * 31}).status_code == 422
    assert api.put("/me/doll-name", json={"name": "L" * 30}).status_code == 200


def test_doll_name_is_private_to_each_parent(api):
    api.put("/me/doll-name", json={"name": "Luna"})
    assert api.fake.rows[1].get("doll_name") is None
