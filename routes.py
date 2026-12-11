import re
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field, field_validator
import voice
import db
from auth import check_pw, current_parent, hash_pw, make_token

router = APIRouter()


class Credentials(BaseModel):
    email: EmailStr
    password: str


class ProfileIn(BaseModel):
    """Name and phone of the parent (both optional: an empty value clears the field)."""
    name: Optional[str] = Field(default=None, max_length=60)
    phone: Optional[str] = Field(default=None, max_length=25)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v):
        v = (v or "").strip()
        return v or None

    @field_validator("phone")
    @classmethod
    def clean_phone(cls, v):
        v = (v or "").strip()
        if not v:
            return None
        # digits, spaces and + ( ) - . only, with 6 to 15 digits (E.164 maximum)
        if not re.fullmatch(r"\+?[0-9 ().\-]+", v) or not 6 <= len(re.sub(r"\D", "", v)) <= 15:
            raise ValueError("Invalid phone number")
        return v


class EmailChange(BaseModel):
    email: EmailStr
    current_password: str


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=6)

    @field_validator("new_password")
    @classmethod
    def bcrypt_limit(cls, v):
        if len(v.encode()) > 72:   # bcrypt only reads the first 72 bytes
            raise ValueError("Password too long (72 bytes maximum)")
        return v


class AvatarIn(BaseModel):
    """A small JPEG as a data URL (the web app shrinks the photo to 256 px first); null removes it."""
    avatar: Optional[str] = None

    @field_validator("avatar")
    @classmethod
    def check_avatar(cls, v):
        if v is None:
            return v
        if len(v) > 200_000 or not re.fullmatch(r"data:image/jpeg;base64,[A-Za-z0-9+/]+=*", v):
            raise ValueError("Invalid avatar image")
        return v


class DollNameIn(BaseModel):
    """Name the parent gives to the doll; null or empty goes back to the default "Smart Doll"."""
    name: Optional[str] = Field(default=None, max_length=30)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v):
        v = " ".join((v or "").split())   # trims and collapses inner whitespace
        return v or None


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

@router.delete("/children/{child_id}")
def delete_child(child_id: int, pid: int = Depends(current_parent)):
    deleted = db.delete_child(child_id, pid)

    if not deleted:
        raise HTTPException(404, "Child not found")

    return {"deleted": True}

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

# ---------- parent account ----------
def _public(row: dict) -> dict:
    """The parent's account as sent to the web app (never the password hash)."""
    return {"id": row["id"], "email": row["email"], "name": row.get("name"), "phone": row.get("phone"),
            "avatar": row.get("avatar"), "created_at": row.get("created_at"),
            "doll_name": row.get("doll_name"),
            # accounts created before this feature have no flag: they are not asked (they can use the settings)
            "doll_name_asked": row.get("doll_name_asked", True)}


def _me(pid: int) -> dict:
    row = db.get_parent(pid)
    if not row:
        raise HTTPException(401, "Invalid or expired token")
    return row


def _check_current_password(row: dict, password: str):
    # 400 and not 401/403: the web app logs the user out on those two codes
    if not check_pw(password, row["password_hash"]):
        raise HTTPException(400, "Wrong current password")


@router.get("/me")
def get_me(pid: int = Depends(current_parent)):
    return _public(_me(pid))


@router.put("/me")
def update_me(body: ProfileIn, pid: int = Depends(current_parent)):
    _me(pid)
    return _public(db.update_parent(pid, name=body.name, phone=body.phone))


@router.put("/me/email")
def change_email(body: EmailChange, pid: int = Depends(current_parent)):
    row = _me(pid)
    _check_current_password(row, body.current_password)
    other = db.get_parent_by_email(body.email)
    if other and other["id"] != pid:
        raise HTTPException(409, "Email already registered")
    return _public(db.update_parent(pid, email=body.email.strip().lower()))


@router.put("/me/password")
def change_password(body: PasswordChange, pid: int = Depends(current_parent)):
    row = _me(pid)
    _check_current_password(row, body.current_password)
    db.update_parent(pid, password_hash=hash_pw(body.new_password))
    return {"changed": True}


@router.put("/me/avatar")
def set_avatar(body: AvatarIn, pid: int = Depends(current_parent)):
    _me(pid)
    return _public(db.update_parent(pid, avatar=body.avatar))


@router.put("/me/doll-name")
def set_doll_name(body: DollNameIn, pid: int = Depends(current_parent)):
    """Choose (or clear, or skip with null) the doll's name. Either way the parent has now been asked."""
    _me(pid)
    return _public(db.update_parent(pid, doll_name=body.name, doll_name_asked=True))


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