
from pydantic import BaseModel, ConfigDict, Field


class RoleUpdate(BaseModel):
    role_name: str = Field(
        min_length=1,
        max_length=50
    )


class UserStatusUpdate(BaseModel):
    is_active: bool


class AdminUserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role_id: int
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
