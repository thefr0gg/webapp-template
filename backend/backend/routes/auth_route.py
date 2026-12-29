"""
Authentication routes: register, login, logout, refresh, me.


file: backend/backend/routes/auth_route.py
"""

from backend.auth.auth import Auth
from backend.auth.dependency import get_auth
from backend.database.tables import User

# Logger
from backend.logger import logger
from backend.rate_limiter.depends import RateLimiter
from backend.route_models import (
    LoginRequest,
    MessageResponse,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from backend.settings import settings
from fastapi import APIRouter, Depends, HTTPException, Request, status

auth_router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


def _token_response(user: User, access_token: str, refresh_token: str) -> TokenResponse:
    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.access_token_expire_minutes * 60,
        user=user,
    )


def _user_scopes(user: User) -> list[str]:
    return [s for s in user.scopes.split(",") if s]


@auth_router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(RateLimiter(times=5, minutes=1))],
)
async def register(payload: RegisterRequest, auth: Auth = Depends(get_auth)):
    existing = auth._get_user_by_email(payload.email)
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        email=payload.email,
        password_hash=auth.hash_password(payload.password),
    )
    auth._save_user(user)
    logger.info(f"New user registered: {user.email}")
    return user


@auth_router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(RateLimiter(times=10, minutes=1))],
)
async def login(
    payload: LoginRequest,
    request: Request,
    auth: Auth = Depends(get_auth),
):
    user = auth.authenticate_user(payload.email, payload.password)
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or password")

    access_token = auth.create_access_token(user.id, _user_scopes(user))
    refresh_token = auth.create_refresh_token(
        user.id, device_id=request.client.host if request.client else "unknown"
    )

    auth.log_auth_event(
        user_id=user.id,
        event_type="login",
        ip=request.client.host if request.client else "unknown",
        user_agent=request.headers.get("user-agent", ""),
    )

    return _token_response(user, access_token, refresh_token)


@auth_router.post("/logout", response_model=MessageResponse)
async def logout(payload: RefreshRequest, auth: Auth = Depends(get_auth)):
    """Revoke the given refresh token. Access tokens simply expire."""
    try:
        data = auth.verify_refresh_token(payload.refresh_token)
        auth.revoke_refresh_token(data.token_id)
    except HTTPException:
        pass  # already invalid/revoked: logging out is idempotent
    return MessageResponse(message="Logged out")


@auth_router.post("/refresh", response_model=TokenResponse)
async def refresh(payload: RefreshRequest, auth: Auth = Depends(get_auth)):
    new_refresh_token = auth.rotate_refresh_token(payload.refresh_token)
    data = auth.verify_refresh_token(new_refresh_token)
    user = auth._get_user(data.user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    access_token = auth.create_access_token(user.id, _user_scopes(user))
    return _token_response(user, access_token, new_refresh_token)


@auth_router.get("/me", response_model=UserResponse)
async def me(request: Request, auth: Auth = Depends(get_auth)):
    return auth.get_current_user(request)
