"""Authentication session endpoints for OceanView 3D (Google & Email sign-in)."""

from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()


class AuthSessionRequest(BaseModel):
    provider: Literal["google", "email"]
    email: str = Field(..., min_length=3, max_length=160)
    name: str | None = Field(default=None, max_length=100)


class AuthUserResponse(BaseModel):
    id: str
    name: str
    email: str
    initials: str
    provider: Literal["google", "email"]
    token: str
    signed_in_at: str


def _derive_name_and_initials(email: str, name: str | None) -> tuple[str, str]:
    clean_name = (name or "").strip()
    if not clean_name:
        local = email.split("@", 1)[0].replace(".", " ").replace("_", " ").replace("-", " ")
        clean_name = " ".join(part.capitalize() for part in local.split() if part) or "Ocean Researcher"
    parts = [p for p in clean_name.split() if p]
    if len(parts) >= 2:
        initials = (parts[0][0] + parts[-1][0]).upper()
    else:
        initials = clean_name[:2].upper()
    return clean_name, initials


@router.post("/session", response_model=AuthUserResponse)
def create_auth_session(payload: AuthSessionRequest) -> AuthUserResponse:
    email = payload.email.strip().lower()
    if "@" not in email or "." not in email.split("@", 1)[-1]:
        raise HTTPException(status_code=422, detail="Please enter a valid email address")

    display_name, initials = _derive_name_and_initials(email, payload.name)
    user_id = hashlib.sha256(email.encode("utf-8")).hexdigest()[:12]
    token = secrets.token_urlsafe(24)
    return AuthUserResponse(
        id=user_id,
        name=display_name,
        email=email,
        initials=initials,
        provider=payload.provider,
        token=token,
        signed_in_at=datetime.now(timezone.utc).isoformat(),
    )
