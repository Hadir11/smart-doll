from typing import Optional
import psycopg
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
import voice
import db
from auth import check_pw, current_parent, hash_pw, make_token

router = APIRouter()


class Credentials(BaseModel):
    email: EmailStr
    password: str


class ChildIn(BaseModel):
    name: str = Field(min_length=1, max_length=40)
    age: Optional[int] = None
    doll_id: str = "doll1"

@router.put("/children/{child_id}")
def update_child(child_id: int, body: ChildIn, pid: int = Depends(current_parent)):
    row = db.fetch_one(
        "UPDATE children SET name=%s, age=%s, doll_id=%s WHERE id=%s AND parent_id=%s RETURNING *",
        (body.name.strip(), body.age, body.doll_id, child_id, pid))
    if not row:
        raise HTTPException(404, "Child not found")
    return row

class TopicIn(BaseModel):
    title: str
    subject: Optional[str] = None
    content: str
    active: bool = True


@router.post("/auth/register")
def register(body: Credentials):
    if db.fetch_one("SELECT id FROM parents WHERE email=%s", (body.email,)):
        raise HTTPException(409, "Email already registered")
    row = db.fetch_one(
        "INSERT INTO parents (email, password_hash) VALUES (%s,%s) RETURNING id",
        (body.email, hash_pw(body.password)))
    return {"token": make_token(row["id"])}


@router.post("/auth/login")
def login(body: Credentials):
    row = db.fetch_one("SELECT id, password_hash FROM parents WHERE email=%s", (body.email,))
    if not row or not check_pw(body.password, row["password_hash"]):
        raise HTTPException(401, "Wrong email or password")
    return {"token": make_token(row["id"])}


# ---------- children ----------
@router.get("/children")
def list_children(pid: int = Depends(current_parent)):
    return db.fetch_all("SELECT * FROM children WHERE parent_id=%s ORDER BY id", (pid,))


@router.post("/children")
def add_child(body: ChildIn, pid: int = Depends(current_parent)):
    return db.fetch_one(
        "INSERT INTO children (parent_id, name, age, doll_id) VALUES (%s,%s,%s,%s) RETURNING *",
        (pid, body.name, body.age, body.doll_id))


# ---------- topics ----------
@router.get("/topics")
def list_topics(pid: int = Depends(current_parent)):
    return db.fetch_all("SELECT * FROM topics WHERE parent_id=%s ORDER BY id", (pid,))


@router.post("/topics")
def add_topic(body: TopicIn, pid: int = Depends(current_parent)):
    return db.fetch_one(
        "INSERT INTO topics (parent_id, title, subject, content, active) "
        "VALUES (%s,%s,%s,%s,%s) RETURNING *",
        (pid, body.title, body.subject, body.content, body.active))


@router.put("/topics/{topic_id}")
def update_topic(topic_id: int, body: TopicIn, pid: int = Depends(current_parent)):
    row = db.fetch_one(
        "UPDATE topics SET title=%s, subject=%s, content=%s, active=%s "
        "WHERE id=%s AND parent_id=%s RETURNING *",
        (body.title, body.subject, body.content, body.active, topic_id, pid))
    if not row:
        raise HTTPException(404, "Topic not found")
    return row


@router.delete("/topics/{topic_id}")
def delete_topic(topic_id: int, pid: int = Depends(current_parent)):
    try:
        row = db.fetch_one("DELETE FROM topics WHERE id=%s AND parent_id=%s RETURNING id",
                           (topic_id, pid))
    except psycopg.errors.ForeignKeyViolation:
        raise HTTPException(409, "Cette leçon a un historique : désactivez-la au lieu de la supprimer.")
    if not row:
        raise HTTPException(404, "Topic not found")
    return {"deleted": True}


def _own_child(child_id: int, pid: int):
    if not db.fetch_one("SELECT id FROM children WHERE id=%s AND parent_id=%s", (child_id, pid)):
        raise HTTPException(404, "Child not found")


@router.get("/sessions")
def list_sessions(child_id: int, pid: int = Depends(current_parent)):
    _own_child(child_id, pid)
    return db.fetch_all("""
        SELECT s.id, s.started_at, s.ended_at, t.title AS topic,
               COUNT(a.id) AS questions,
               COUNT(a.id) FILTER (WHERE a.is_correct) AS correct
        FROM sessions s
        JOIN topics t ON t.id = s.topic_id
        LEFT JOIN attempts a ON a.session_id = s.id
        WHERE s.child_id = %s
        GROUP BY s.id, t.title
        ORDER BY s.id DESC""", (child_id,))


@router.get("/sessions/{session_id}")
def session_detail(session_id: int, pid: int = Depends(current_parent)):
    s = db.fetch_one("""
        SELECT s.id, s.started_at, s.ended_at, t.title AS topic, c.name AS child
        FROM sessions s
        JOIN children c ON c.id = s.child_id
        JOIN topics t ON t.id = s.topic_id
        WHERE s.id = %s AND c.parent_id = %s""", (session_id, pid))
    if not s:
        raise HTTPException(404, "Session not found")
    return {
        "session": s,
        "messages": db.fetch_all(
            "SELECT role, text, created_at FROM messages WHERE session_id=%s ORDER BY id", (session_id,)),
        "attempts": db.fetch_all(
            "SELECT question, child_answer, is_correct, difficulty, created_at "
            "FROM attempts WHERE session_id=%s ORDER BY id", (session_id,)),
    }


@router.get("/children/{child_id}/progress")
def child_progress(child_id: int, pid: int = Depends(current_parent)):
    _own_child(child_id, pid)
    rows = db.fetch_all("""
        SELECT t.id AS topic_id, t.title,
               COUNT(a.id) AS total,
               COUNT(a.id) FILTER (WHERE a.is_correct) AS correct,
               COALESCE(p.level, 1) AS level
        FROM topics t
        LEFT JOIN attempts a ON a.topic_id = t.id
             AND a.session_id IN (SELECT id FROM sessions WHERE child_id = %s)
        LEFT JOIN progress p ON p.topic_id = t.id AND p.child_id = %s
        WHERE t.parent_id = %s
        GROUP BY t.id, t.title, p.level
        ORDER BY t.id""", (child_id, child_id, pid))
    for r in rows:
        r["percent"] = round(100 * r["correct"] / r["total"]) if r["total"] else None
        if r["total"] == 0:
            r["advice"] = "Pas encore pratiqué."
        elif r["total"] >= 3 and r["percent"] < 60:
            r["advice"] = f"À améliorer : pratiquez « {r['title']} »."
        else:
            r["advice"] = "Bon travail, continuez !"
    return rows


@router.get("/doll/{doll_id}/status")
def doll_status(doll_id: str, pid: int = Depends(current_parent)):
    if not db.fetch_one("SELECT id FROM children WHERE doll_id=%s AND parent_id=%s", (doll_id, pid)):
        raise HTTPException(404, "Doll not found")
    row = db.fetch_one("SELECT detail, created_at FROM events WHERE doll_id=%s AND type='status' "
                       "ORDER BY id DESC LIMIT 1", (doll_id,))
    d = voice.dolls.get(doll_id)
    s = d.session if d else None
    return {
        "online": bool(row and row["detail"] == "online"),
        "last_seen": row["created_at"] if row else None,
        "busy": bool(d and d.mode != "LISTENING"),
        "session": ({"id": s["id"], "child_id": s["child"]["id"], "child_name": s["name"],
                     "topic_id": s["topic"]["id"], "topic_title": s["topic"]["title"],
                     "question_number": s["n"] + 1} if s else None),
    }