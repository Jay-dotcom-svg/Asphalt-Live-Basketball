"""Self-contained JWT + bcrypt authentication backed by MongoDB."""

import os
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from pymongo.errors import DuplicateKeyError


DEV_JWT_SECRET = "dev-insecure-jwt-secret-change-me-32bytes"


def _jwt_secret() -> str:
    secret = os.environ.get("JWT_SECRET", "").strip()
    if secret:
        return secret
    if os.environ.get("APP_ENV", "").lower() == "production":
        raise RuntimeError("JWT_SECRET must be set in production")
    return DEV_JWT_SECRET


def _jwt_expire_hours() -> int:
    try:
        return max(1, int(os.environ.get("JWT_EXPIRE_HOURS", "168")))
    except ValueError:
        return 168


def _admin_emails() -> set[str]:
    return {e.strip().lower() for e in os.environ.get("ADMIN_EMAIL", "").split(",") if e.strip()}


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    if not password_hash:
        return False
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(user_id: str, email: str, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "email": email,
        "role": role,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=_jwt_expire_hours())).timestamp()),
    }
    return jwt.encode(payload, _jwt_secret(), algorithm="HS256")


def verify_session_token(token: str) -> dict:
    try:
        return jwt.decode(token, _jwt_secret(), algorithms=["HS256"], leeway=5)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired session")


def require_user(request: Request) -> dict:
    """FastAPI dependency: extracts and verifies `Authorization: Bearer <jwt>`."""
    auth = request.headers.get("authorization", "")
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in")
    claims = verify_session_token(token)
    return {"user_id": claims["sub"], "email": claims.get("email"), "claims": claims}


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    name: str = Field(default="", max_length=80)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


def build_auth_router(db) -> APIRouter:
    router = APIRouter(prefix="/api/auth", tags=["auth"])

    @router.get("/config")
    def auth_config():
        return {"enabled": True, "provider": "local"}

    @router.post("/register", status_code=201)
    async def register(body: RegisterIn):
        email = body.email.strip().lower()
        name = body.name.strip() or email.split("@")[0]
        user_id = f"usr_{uuid.uuid4().hex[:16]}"
        role = "admin" if email in _admin_emails() else "member"
        now = datetime.now(timezone.utc).isoformat()
        doc = {
            "user_id": user_id,
            "email": email,
            "name": name,
            "role": role,
            "password_hash": hash_password(body.password),
            "favorites": [],
            "alerts": False,
            "created_at": now,
        }
        try:
            await db.users.insert_one(doc)
        except DuplicateKeyError:
            raise HTTPException(status_code=409, detail="An account with that email already exists")
        token = create_access_token(user_id, email, role)
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {"user_id": user_id, "email": email, "name": name, "role": role},
        }

    @router.post("/login")
    async def login(body: LoginIn):
        email = body.email.strip().lower()
        user = await db.users.find_one({"email": email}, {"_id": 0})
        if not user or not verify_password(body.password, user.get("password_hash", "")):
            raise HTTPException(status_code=401, detail="Invalid email or password")
        role = user.get("role") or ("admin" if email in _admin_emails() else "member")
        token = create_access_token(user["user_id"], email, role)
        return {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "user_id": user["user_id"],
                "email": email,
                "name": user.get("name") or email.split("@")[0],
                "role": role,
            },
        }

    return router
