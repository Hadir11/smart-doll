"""Data layer backed by a json-server instance (https://github.com/typicode/json-server).

json-server exposes db.json as a REST API (GET/POST/PATCH/DELETE on /<table>).
It has no joins, no aggregation and no constraints, so those are done here in Python.
"""
import os
import time
from datetime import datetime, timezone

import httpx
from dotenv import load_dotenv

load_dotenv()

BASE_URL = os.environ.get("JSON_SERVER_URL", "http://127.0.0.1:3000")

client = httpx.Client(base_url=BASE_URL, timeout=10)


class IntegrityError(Exception):
    """Raised when an operation would break a reference (replaces the SQL foreign key error)."""


def _now():
    return datetime.now(timezone.utc).isoformat()


def init_db():
    """Wait until json-server answers. The tables come from db.json."""
    last = None
    for _ in range(30):
        try:
            client.get("/parents", params={"_limit": 1}).raise_for_status()
            return
        except Exception as e:
            last = e
            time.sleep(1)
    raise RuntimeError(f"json-server not reachable at {BASE_URL}: {last}")


# ---------- generic helpers ----------
def find(table, _sort=None, _order="asc", _limit=None, **filters):
    params = {k: (str(v).lower() if isinstance(v, bool) else v) for k, v in filters.items()}
    if _sort:
        params.update({"_sort": _sort, "_order": _order})
    if _limit:
        params["_limit"] = _limit
    r = client.get(f"/{table}", params=params)
    r.raise_for_status()
    return r.json()


def find_one(table, **filters):
    rows = find(table, **filters)
    return rows[0] if rows else None


def get(table, id_):
    r = client.get(f"/{table}/{id_}")
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r.json()


def insert(table, **fields):
    r = client.post(f"/{table}", json=fields)
    r.raise_for_status()
    return r.json()


def update(table, id_, **fields):
    r = client.patch(f"/{table}/{id_}", json=fields)
    if r.status_code == 404:
        return None
    r.raise_for_status()
    return r.json()


def delete(table, id_):
    r = client.delete(f"/{table}/{id_}")
    if r.status_code == 404:
        return False
    r.raise_for_status()
    return True


# ---------- parents ----------
def get_parent_by_email(email):
    return find_one("parents", email=email.strip().lower())


def create_parent(email, password_hash):
    # doll_name_asked=False: the web app offers a new parent to name the doll (once, can be skipped)
    return insert("parents", email=email.strip().lower(), password_hash=password_hash, created_at=_now(),
                  doll_name=None, doll_name_asked=False)


def get_parent(parent_id):
    return get("parents", parent_id)


def update_parent(parent_id, **fields):
    """Update profile fields (name, phone, avatar, email, password_hash, doll_name, doll_name_asked) of one parent."""
    return update("parents", parent_id, **fields)


# ---------- children ----------
def list_children(parent_id):
    return find("children", _sort="id", parent_id=parent_id)


def get_child(child_id):
    return get("children", child_id)


def create_child(parent_id, name, age, doll_id):
    return insert("children", parent_id=parent_id, name=name, age=age, doll_id=doll_id)


def update_child(child_id, parent_id, name, age, doll_id):
    child = get("children", child_id)
    if not child or child["parent_id"] != parent_id:
        return None
    return update("children", child_id, name=name, age=age, doll_id=doll_id)

def delete_child(child_id, parent_id):
    """Delete a child and all data associated with that child."""
    child = own_child(child_id, parent_id)
    if not child:
        return False

    topics = find("topics", child_id=child_id)
    sessions = find("sessions", child_id=child_id)

    # Delete messages and attempts associated with each session
    for session in sessions:
        for message in find("messages", session_id=session["id"]):
            delete("messages", message["id"])

        for attempt in find("attempts", session_id=session["id"]):
            delete("attempts", attempt["id"])

    # Delete attempts and progress associated with each lesson
    for topic in topics:
        for attempt in find("attempts", topic_id=topic["id"]):
            delete("attempts", attempt["id"])

        for progress in find("progress", topic_id=topic["id"]):
            delete("progress", progress["id"])

        delete("topics", topic["id"])

    # Delete any remaining progress records for this child
    for progress in find("progress", child_id=child_id):
        delete("progress", progress["id"])

    # Delete sessions
    for session in sessions:
        delete("sessions", session["id"])

    # Finally, delete the child
    return delete("children", child_id)

def own_child(child_id, parent_id):
    child = get("children", child_id)
    return child if child and child["parent_id"] == parent_id else None


def doll_owned_by(doll_id, parent_id):
    return find_one("children", doll_id=doll_id, parent_id=parent_id)


# ---------- topics ----------
def list_topics(parent_id, child_id=None):
    """Lessons of a parent. Each lesson belongs to ONE child; pass child_id to get only that child's."""
    filters = {"parent_id": parent_id}
    if child_id is not None:
        filters["child_id"] = child_id
    return find("topics", _sort="id", **filters)


def get_topic(topic_id):
    return get("topics", topic_id)


def get_active_topic(topic_id, parent_id, child_id=None):
    """Active lesson owned by the parent (and, if child_id is given, assigned to that child)."""
    t = get("topics", topic_id)
    if not t or t["parent_id"] != parent_id or not t["active"]:
        return None
    if child_id is not None and t.get("child_id") != child_id:
        return None
    return t


def create_topic(parent_id, child_id, title, subject, content, active):
    return insert("topics", parent_id=parent_id, child_id=child_id, title=title, subject=subject,
                  content=content, active=active)


def update_topic(topic_id, parent_id, title, subject, content, active):
    t = get("topics", topic_id)
    if not t or t["parent_id"] != parent_id:
        return None
    return update("topics", topic_id, title=title, subject=subject, content=content, active=active)


def delete_topic(topic_id, parent_id):
    """True if deleted, False if not found. Raises IntegrityError if the topic has history."""
    t = get("topics", topic_id)
    if not t or t["parent_id"] != parent_id:
        return False
    if (find("sessions", topic_id=topic_id, _limit=1) or find("attempts", topic_id=topic_id, _limit=1)
            or find("progress", topic_id=topic_id, _limit=1)):
        raise IntegrityError("topic has history")
    return delete("topics", topic_id)


# ---------- progress ----------
def get_level(child_id, topic_id):
    row = find_one("progress", child_id=child_id, topic_id=topic_id)
    return row["level"] if row else 1


def save_level(child_id, topic_id, level):
    row = find_one("progress", child_id=child_id, topic_id=topic_id)
    if row:
        update("progress", row["id"], level=level, updated_at=_now())
    else:
        insert("progress", child_id=child_id, topic_id=topic_id, level=level, updated_at=_now())


# ---------- sessions / messages / attempts ----------
def create_session(child_id, topic_id):
    return insert("sessions", child_id=child_id, topic_id=topic_id, started_at=_now(), ended_at=None)["id"]


def end_session(session_id):
    update("sessions", session_id, ended_at=_now())


def add_message(session_id, role, text):
    insert("messages", session_id=session_id, role=role, text=text, created_at=_now())


def add_attempt(session_id, topic_id, question, answer, is_correct, difficulty):
    insert("attempts", session_id=session_id, topic_id=topic_id, question=question,
           child_answer=answer, is_correct=is_correct, difficulty=difficulty, created_at=_now())


def list_sessions(child_id):
    """Sessions of a child with topic title and question/correct counts, newest first."""
    out = []
    for s in find("sessions", child_id=child_id, _sort="id", _order="desc"):
        topic = get("topics", s["topic_id"])
        attempts = find("attempts", session_id=s["id"])
        out.append({"id": s["id"], "started_at": s["started_at"], "ended_at": s["ended_at"],
                    "topic": topic["title"] if topic else None,
                    "questions": len(attempts),
                    "correct": sum(1 for a in attempts if a["is_correct"])})
    return out


def session_detail(session_id, parent_id):
    s = get("sessions", session_id)
    if not s:
        return None
    child = get("children", s["child_id"])
    if not child or child["parent_id"] != parent_id:
        return None
    topic = get("topics", s["topic_id"])
    return {
        "session": {"id": s["id"], "started_at": s["started_at"], "ended_at": s["ended_at"],
                    "topic": topic["title"] if topic else None, "child": child["name"]},
        "messages": [{"role": m["role"], "text": m["text"], "created_at": m["created_at"]}
                     for m in find("messages", session_id=session_id, _sort="id")],
        "attempts": [{k: a[k] for k in ("question", "child_answer", "is_correct", "difficulty", "created_at")}
                     for a in find("attempts", session_id=session_id, _sort="id")],
    }


def child_progress(child_id, parent_id):
    session_ids = {s["id"] for s in find("sessions", child_id=child_id)}
    attempts = [a for a in find("attempts") if a["session_id"] in session_ids]
    levels = {p["topic_id"]: p["level"] for p in find("progress", child_id=child_id)}
    rows = []
    for t in find("topics", parent_id=parent_id, child_id=child_id, _sort="id"):
        mine = [a for a in attempts if a["topic_id"] == t["id"]]
        rows.append({"topic_id": t["id"], "title": t["title"], "total": len(mine),
                     "correct": sum(1 for a in mine if a["is_correct"]),
                     "level": levels.get(t["id"], 1)})
    return rows


# ---------- events ----------
def log_event(doll_id, type_, detail=""):
    insert("events", doll_id=doll_id, type=type_, detail=detail, created_at=_now())


def list_events(limit=50):
    return find("events", _sort="id", _order="desc", _limit=limit)


def last_status(doll_id):
    rows = find("events", doll_id=doll_id, type="status", _sort="id", _order="desc", _limit=1)
    return rows[0] if rows else None