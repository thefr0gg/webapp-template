"""
Request/response schemas for the user CRUD routes.


file: backend/backend/route_models/user.py
"""

from backend.route_models.auth import UserResponse
from pydantic import BaseModel, EmailStr


class UserUpdateRequest(BaseModel):
    email: EmailStr | None = None
    is_active: bool | None = None


class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    limit: int
    offset: int
