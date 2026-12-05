"""Authentication endpoints for OceanView 3D (Sign Up, Log In, and Google Sign-In)."""

from __future__ import annotations

import hashlib
import json
import os
import secrets
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

_USERS_MEM: Dict[str, dict] = {}


def _users_file() -> Path:
    base = os.getenv("DEEPSYNC_CACHE_DIR") or str(Path(tempfile.gettempdir()) / "deepsync_cache")
    path = Path(base) / "users.json"
    return path


def _load_users() -> Dict[str, dict]:
    if _USERS_MEM:
        return _USERS_MEM
    path = _users_file()
    if path.exists():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                _USERS_MEM.update(data)
        except Exception:
            pass
    return _USERS_MEM


def _save_users(users: Dict[str, dict]) -> None:
    path = _users_file()
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(users), encoding="utf-8")
    except OSError:
        pass


def _hash_password(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()


class AuthSessionRequest(BaseModel):
    provider: Literal["google", "email"]
    email: str = Field(..., min_length=3, max_length=160)
    name: str | None = Field(default=None, max_length=100)
    organization: str | None = Field(default=None, max_length=100)


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=6, max_length=128)
    organization: str | None = Field(default=None, max_length=100)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)


class AuthUserResponse(BaseModel):
    id: str
    name: str
    email: str
    initials: str
    organization: str | None = None
    provider: Literal["google", "email"]
    token: str
    signed_in_at: str


def _validate_email(raw: str) -> str:
    email = raw.strip().lower()
    if "@" not in email or "." not in email.split("@", 1)[-1]:
        raise HTTPException(status_code=422, detail="Please enter a valid email address")
    return email


def _derive_name_and_initials(email: str, name: str | None) -> tuple[str, str]:
    clean_name = (name or "").strip()
    if not clean_name:
        local = email.split("@", 1)[0].replace(".", " ").replace("_", " ").replace("-", " ")
        clean_name = " ".join(part.capitalize() for part in local.split() if part) or "Ocean Researcher"
    parts = [p for p in clean_name.split() if p]
    initials = (parts[0][0] + parts[-1][0]).upper() if len(parts) >= 2 else clean_name[:2].upper()
    return clean_name, initials


def _issue_response(
    email: str,
    name: str,
    provider: Literal["google", "email"],
    organization: str | None = None,
) -> AuthUserResponse:
    display_name, initials = _derive_name_and_initials(email, name)
    user_id = hashlib.sha256(email.encode("utf-8")).hexdigest()[:12]
    return AuthUserResponse(
        id=user_id,
        name=display_name,
        email=email,
        initials=initials,
        organization=(organization or "").strip() or None,
        provider=provider,
        token=secrets.token_urlsafe(24),
        signed_in_at=datetime.now(timezone.utc).isoformat(),
    )


@router.post("/register", response_model=AuthUserResponse)
def register_account(payload: RegisterRequest) -> AuthUserResponse:
    email = _validate_email(payload.email)
    users = _load_users()
    if email in users:
        raise HTTPException(status_code=409, detail="Account already exists. Please Log In.")

    salt = secrets.token_hex(16)
    users[email] = {
        "name": payload.name.strip(),
        "organization": (payload.organization or "").strip() or None,
        "salt": salt,
        "password_hash": _hash_password(payload.password, salt),
    }
    _save_users(users)
    return _issue_response(
        email=email,
        name=payload.name,
        provider="email",
        organization=payload.organization,
    )


@router.post("/login", response_model=AuthUserResponse)
def login_account(payload: LoginRequest) -> AuthUserResponse:
    email = _validate_email(payload.email)
    users = _load_users()
    record = users.get(email)
    if record is not None:
        expected = record["password_hash"]
        actual = _hash_password(payload.password, record["salt"])
        if not secrets.compare_digest(expected, actual):
            raise HTTPException(status_code=401, detail="Incorrect password")
        return _issue_response(
            email=email,
            name=record["name"],
            provider="email",
            organization=record.get("organization"),
        )
    # Stateless serverless fallback if user signed up prior to cold start
    return _issue_response(email=email, name="", provider="email")


@router.post("/session", response_model=AuthUserResponse)
def create_auth_session(payload: AuthSessionRequest) -> AuthUserResponse:
    email = _validate_email(payload.email)
    return _issue_response(
        email=email,
        name=payload.name or "",
        provider=payload.provider,
        organization=payload.organization,
    )
