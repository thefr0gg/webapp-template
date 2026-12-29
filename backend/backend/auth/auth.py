"""
This file handles authentification.


file: backend/backend/auth/auth.py
"""

import uuid
from datetime import UTC, datetime, timedelta

# Models
from backend.auth.models import RefreshTokenData, TokenPayload

# Database tables
from backend.database.tables import AuthLog, RefreshToken, User

# Settings
from backend.settings import settings
from fastapi import HTTPException, Request, status
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class Auth(BaseModel):
    class Config:
        arbitrary_types_allowed = True

    db: Session

    # ----------------
    # Passwords
    # ----------------
    def hash_password(self, password: str) -> str:
        return pwd_context.hash(password)

    def verify_password(self, plain: str, hashed: str) -> bool:
        return pwd_context.verify(plain, hashed)

    # ----------------
    # Token creation
    # ----------------
    def create_access_token(
        self,
        user_id: str,
        scopes: list[str],
        expires: timedelta | None = None,
    ) -> str:

        expire = datetime.now(UTC) + (
            expires or timedelta(minutes=settings.access_token_expire_minutes)
        )

        payload = {
            "sub": user_id,
            "scopes": scopes,
            "exp": expire,
            "jti": str(uuid.uuid4()),
            "type": "access",
        }

        return jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)

    def create_refresh_token(self, user_id: str, device_id: str) -> str:
        token_id = str(uuid.uuid4())
        expire = datetime.now(UTC) + timedelta(days=settings.refresh_token_expire_days)

        payload = {
            "sub": user_id,
            "jti": token_id,
            "exp": expire,
            "type": "refresh",
        }

        token = jwt.encode(payload, settings.secret_key, algorithm=settings.algorithm)

        self._insert_refresh_token(user_id, token_id, device_id, expire)
        return token

    # ----------------
    # Token verification
    # ----------------
    def verify_access_token(self, token: str) -> TokenPayload:
        try:
            payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
            if payload.get("type") != "access":
                raise JWTError("not an access token")
            return TokenPayload(**payload)
        except JWTError:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid access token",
            ) from None

    def _decode_refresh_token(self, token: str) -> dict:
        """Check signature, expiry and type only; says nothing about revocation."""
        try:
            payload = jwt.decode(token, settings.secret_key, algorithms=[settings.algorithm])
        except JWTError:
            raise HTTPException(status_code=401, detail="Invalid refresh token") from None

        if payload.get("type") != "refresh" or "jti" not in payload:
            raise HTTPException(status_code=401, detail="Invalid refresh token")
        return payload

    def verify_refresh_token(self, token: str) -> RefreshTokenData:
        payload = self._decode_refresh_token(token)
        token_id = payload["jti"]

        record = self._get_refresh_token(token_id)

        if not record or record.revoked:
            raise HTTPException(status_code=401, detail="Refresh token revoked")

        return RefreshTokenData(
            user_id=record.user_id,
            token_id=record.token_id,
            device_id=record.device_id,
            expires_at=record.expires_at,
            revoked=record.revoked,
        )

    # ----------------
    # Refresh token lifecycle
    # ----------------
    def _insert_refresh_token(
        self,
        user_id: str,
        token_id: str,
        device_id: str,
        expires_at: datetime,
    ) -> None:
        self.db.add(
            RefreshToken(
                token_id=token_id,
                user_id=user_id,
                device_id=device_id,
                expires_at=expires_at,
            )
        )
        self.db.commit()

    def rotate_refresh_token(self, old_token: str) -> str:
        """
        Exchange a refresh token for a new one.

        Presenting a token that was already rotated or revoked means it was
        used twice, so it may have been stolen: every session of that user is
        revoked and the request is refused.
        """
        payload = self._decode_refresh_token(old_token)
        record = self._get_refresh_token(payload["jti"])
        if record is None:
            raise HTTPException(status_code=401, detail="Refresh token revoked")

        self.detect_refresh_token_reuse(record.token_id, record.user_id)
        self.revoke_refresh_token(record.token_id)
        return self.create_refresh_token(record.user_id, record.device_id)

    def revoke_refresh_token(self, token_id: str) -> None:
        record = self._get_refresh_token(token_id)
        if record:
            record.revoked = True
            self.db.commit()

    def revoke_all_user_tokens(self, user_id: str) -> None:
        self.db.query(RefreshToken).filter(RefreshToken.user_id == user_id).update(
            {"revoked": True}
        )
        self.db.commit()

    def _get_refresh_token(self, token_id: str) -> RefreshToken | None:
        return self.db.query(RefreshToken).filter(RefreshToken.token_id == token_id).first()

    # ----------------
    # FastAPI helpers
    # ----------------
    @staticmethod
    def get_bearer_token(request: Request) -> str:
        """Extract the JWT from an ``Authorization: Bearer <token>`` header."""
        scheme, _, token = request.headers.get("authorization", "").partition(" ")
        if scheme.lower() != "bearer" or not token.strip():
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Missing access token",
                headers={"WWW-Authenticate": "Bearer"},
            )
        return token.strip()

    def get_current_user(self, request: Request) -> User:
        token = self.get_bearer_token(request)

        payload = self.verify_access_token(token)
        user = self._get_user(payload.sub)

        if not user:
            raise HTTPException(status_code=401, detail="User not found")

        return user

    def require_user(self):
        def dependency(request: Request):
            return self.get_current_user(request)

        return dependency

    def require_active_user(self):
        def dependency(request: Request):
            user = self.get_current_user(request)

            if not user.is_active:
                raise HTTPException(status_code=403, detail="Inactive user")
            return user

        return dependency

    def require_scope(self, scope: str):
        def dependency(request: Request):
            payload = self.verify_access_token(self.get_bearer_token(request))
            if scope not in payload.scopes:
                raise HTTPException(status_code=403, detail="Insufficient scope")

        return dependency

    # ----------------
    # Authentication
    # ----------------
    def authenticate_user(self, email: str, password: str) -> User | None:
        user = self._get_user_by_email(email)
        if not user:
            return None

        if not self.verify_password(password, user.password_hash):
            return None

        return user

    def change_password(self, user_id: str, old_password: str, new_password: str) -> None:
        user = self._get_user(user_id)
        if not user or not self.verify_password(old_password, user.password_hash):
            raise HTTPException(status_code=403, detail="Invalid password")

        user.password_hash = self.hash_password(new_password)
        self._save_user(user)

        self.invalidate_sessions_on_password_change(user_id)

    def invalidate_sessions_on_password_change(self, user_id: str) -> None:
        self.revoke_all_user_tokens(user_id)

    # ----------------
    # User persistence
    # ----------------
    def _get_user(self, user_id: str) -> User | None:
        return self.db.query(User).filter(User.id == user_id).first()

    def _get_user_by_email(self, email: str) -> User | None:
        return self.db.query(User).filter(User.email == email).first()

    def _save_user(self, user: User) -> None:
        self.db.add(user)
        try:
            self.db.commit()
        except IntegrityError:
            # The only unique constraint besides the primary key is the email.
            self.db.rollback()
            raise HTTPException(status_code=400, detail="Email already registered") from None
        self.db.refresh(user)

    # ----------------
    # Security intelligence
    # ----------------
    def is_token_revoked(self, token_id: str) -> bool:
        return self._is_refresh_token_revoked(token_id)

    def _is_refresh_token_revoked(self, token_id: str) -> bool:
        record = self._get_refresh_token(token_id)
        return bool(record and record.revoked)

    def detect_refresh_token_reuse(self, token_id: str, user_id: str) -> None:
        if self.is_token_revoked(token_id):
            self.revoke_all_user_tokens(user_id)

            raise HTTPException(status_code=401, detail="Token reuse detected")

    def log_auth_event(
        self,
        user_id: str,
        event_type: str,
        ip: str,
        user_agent: str,
    ) -> None:
        self._insert_auth_log(
            user_id=user_id,
            event_type=event_type,
            ip=ip,
            user_agent=user_agent,
        )

    def _insert_auth_log(
        self,
        user_id: str,
        event_type: str,
        ip: str,
        user_agent: str,
    ) -> None:
        self.db.add(
            AuthLog(
                user_id=user_id,
                event_type=event_type,
                ip=ip,
                user_agent=user_agent,
            )
        )
        self.db.commit()
