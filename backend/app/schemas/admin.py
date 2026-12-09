from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator
import re


class RoleUpdate(BaseModel):
    role_name: str = Field(min_length=1, max_length=50)


class UserStatusUpdate(BaseModel):
    is_active: bool


class AdminUserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role_name: str = Field(default="employee", min_length=1, max_length=50)


class AdminUserResponse(BaseModel):
    id: int
    full_name: str
    email: str
    role_id: int
    is_active: bool
    department_id: int | None = None
    team_id: int | None = None
    approval_status: str = "approved"
    is_main_super_admin: bool = False
    is_delegated_super_admin: bool = False

    model_config = ConfigDict(from_attributes=True)


class UserApprovalUpdate(BaseModel):
    approval_status: str = Field(pattern="^(approved|rejected)$")


class UserDepartmentTeamUpdate(BaseModel):
    department_id: int = Field(gt=0)
    team_id: int = Field(gt=0)


class DepartmentCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=255)


class DepartmentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None


class DepartmentResponse(BaseModel):
    id: int
    name: str
    description: str | None = None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class TeamCreate(BaseModel):
    department_id: int = Field(gt=0)
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=255)


class TeamUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None


class TeamResponse(BaseModel):
    id: int
    department_id: int
    name: str
    description: str | None = None
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


class EmailDomainCreate(BaseModel):
    domain: str = Field(min_length=3, max_length=255)

    @field_validator("domain")
    @classmethod
    def validate_domain(cls, value: str) -> str:
        domain = value.strip().lower()
        if domain.startswith("@"):
            domain = domain[1:]
        pattern = r"^(?=.{3,255}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$"
        if not re.fullmatch(pattern, domain):
            raise ValueError("Enter a valid domain, for example company.com")
        return domain


class EmailDomainStatusUpdate(BaseModel):
    is_active: bool


class EmailDomainResponse(BaseModel):
    id: int
    domain: str
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
