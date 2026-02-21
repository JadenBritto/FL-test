"""
Auth routes – demo login & Google OAuth.
"""
from __future__ import annotations
from datetime import datetime, timedelta

from fastapi import APIRouter, HTTPException
from jose import jwt

import config
from models.schemas import DemoLoginRequest, GoogleLoginRequest, TokenResponse, UserInfo

router = APIRouter(prefix="/api/auth", tags=["auth"])

# ── Demo users ─────────────────────────────────────
_DEMO_ADMIN = UserInfo(
    name="Admin User",
    email="admin@fedsentiment.ai",
    picture="",
    role="admin",
    client_id=None,
)

def _demo_client(client_id: int) -> UserInfo:
    org = next((o for o in config.CLIENT_ORGS if o["id"] == client_id), config.CLIENT_ORGS[0])
    return UserInfo(
        name=f"{org['name']} Operator",
        email=f"client{client_id}@fedsentiment.ai",
        picture="",
        role="client",
        client_id=client_id,
    )


def _create_token(user: UserInfo) -> str:
    payload = {
        "sub": user.email,
        "name": user.name,
        "role": user.role,
        "client_id": user.client_id,
        "exp": datetime.utcnow() + timedelta(minutes=config.ACCESS_TOKEN_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, config.SECRET_KEY, algorithm=config.ALGORITHM)


# ── Demo login (no Google required) ───────────────
@router.post("/demo-login", response_model=TokenResponse)
async def demo_login(body: DemoLoginRequest):
    if body.role == "admin":
        user = _DEMO_ADMIN
    elif body.role == "client":
        if body.client_id is None or body.client_id not in range(1, config.NUM_CLIENTS + 1):
            raise HTTPException(400, "Invalid client_id (1-5)")
        user = _demo_client(body.client_id)
    else:
        raise HTTPException(400, "role must be 'admin' or 'client'")
    token = _create_token(user)
    return TokenResponse(access_token=token, user=user)


# ── Google OAuth (verify ID token) ────────────────
@router.post("/google", response_model=TokenResponse)
async def google_login(body: GoogleLoginRequest):
    """
    Receives a Google credential (ID token) from the frontend,
    verifies it, and issues a local JWT.
    For demo purposes, if no GOOGLE_CLIENT_ID is set we accept the token
    as-is and extract info from it.
    """
    try:
        from google.oauth2 import id_token
        from google.auth.transport import requests as google_requests

        if config.GOOGLE_CLIENT_ID:
            idinfo = id_token.verify_oauth2_token(
                body.credential,
                google_requests.Request(),
                config.GOOGLE_CLIENT_ID,
            )
        else:
            # Demo fallback – decode without verification
            import json
            import base64
            parts = body.credential.split(".")
            if len(parts) >= 2:
                padded = parts[1] + "=" * (4 - len(parts[1]) % 4)
                idinfo = json.loads(base64.b64decode(padded))
            else:
                raise ValueError("Invalid token format")

        user = UserInfo(
            name=idinfo.get("name", "Google User"),
            email=idinfo.get("email", "user@gmail.com"),
            picture=idinfo.get("picture", ""),
            role=body.role,
            client_id=body.client_id if body.role == "client" else None,
        )
        token = _create_token(user)
        return TokenResponse(access_token=token, user=user)

    except ImportError:
        # google-auth not installed – fall back to demo login
        user = (
            _DEMO_ADMIN
            if body.role == "admin"
            else _demo_client(body.client_id or 1)
        )
        token = _create_token(user)
        return TokenResponse(access_token=token, user=user)

    except Exception as e:
        raise HTTPException(401, f"Google authentication failed: {str(e)}")
