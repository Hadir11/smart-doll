from typing import Optional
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
    row = db.update_child(child_id, pid, body.name.strip(), body.age, body.doll_id)
    if not row:
        raise HTTPException(404, "Child not found")
    return row

class TopicIn(BaseModel):
    title: str
    subject: Optional[str] = None
    content: str
    active: bool = True


class TopicCreate(TopicIn):
    """A lesson is created for ONE child (it is then only visible for that child)."""
    child_id: int


@router.post("/auth/register")
def register(body: Credentials):
    if db.get_parent_by_email(body.email):
        raise HTTPException(409, "Email already registered")
    row = db.create_parent(body.email, hash_pw(body.password))
    return {"token": make_token(row["id"])}


@router.post("/auth/login")
def login(body: Credentials):
    row = db.get_parent_by_email(body.email)
    if not row or not check_pw(body.password, row["password_hash"]):
        raise HTTPException(401, "Wrong email or password")
    return {"token": make_token(row["id"])}

# ---------- children ----------
@router.get("/children")
def list_children(pid: int = Depends(current_parent)):
    return db.list_children(pid)


@router.post("/children")
def add_child(body: ChildIn, pid: int = Depends(current_parent)):
    return db.create_child(pid, body.name, body.age, body.doll_id)


@router.get("/topics")
def list_topics(child_id: Optional[int] = None, pid: int = Depends(current_parent)):
    """All the parent's lessons, or only those of one child with ?child_id=."""
    if child_id is not None:
        _own_child(child_id, pid)
    return db.list_topics(pid, child_id)


@router.post("/topics")
def add_topic(body: TopicCreate, pid: int = Depends(current_parent)):
    _own_child(body.child_id, pid)
    return db.create_topic(pid, body.child_id, body.title, body.subject, body.content, body.active)


@router.put("/topics/{topic_id}")
def update_topic(topic_id: int, body: TopicIn, pid: int = Depends(current_parent)):
    row = db.update_topic(topic_id, pid, body.title, body.subject, body.content, body.active)
    if not row:
        raise HTTPException(404, "Topic not found")
    return row


@router.delete("/topics/{topic_id}")
def delete_topic(topic_id: int, pid: int = Depends(current_parent)):
    try:
        row = db.delete_topic(topic_id, pid)
    except db.IntegrityError:
        raise HTTPException(409, "Cette leçon a un historique : désactivez-la au lieu de la supprimer.")
    if not row:
        raise HTTPException(404, "Topic not found")
    return {"deleted": True}

def _own_child(child_id: int, pid: int):
    if not db.own_child(child_id, pid):
        raise HTTPException(404, "Child not found")


@router.get("/sessions")
def list_sessions(child_id: int, pid: int = Depends(current_parent)):
    _own_child(child_id, pid)
    return db.list_sessions(child_id)


@router.get("/sessions/{session_id}")
def session_detail(session_id: int, pid: int = Depends(current_parent)):
    detail = db.session_detail(session_id, pid)
    if not detail:
        raise HTTPException(404, "Session not found")
    return detail


@router.get("/children/{child_id}/progress")
def child_progress(child_id: int, pid: int = Depends(current_parent)):
    _own_child(child_id, pid)
    rows = db.child_progress(child_id, pid)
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
    if not db.doll_owned_by(doll_id, pid):
        raise HTTPException(404, "Doll not found")
    row = db.last_status(doll_id)
    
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