from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, get_db
from app.models.user import User
from app.models.department import Department
from app.models.team import Team

router = APIRouter(
    prefix="/users",
    tags=["Users"]
)


@router.get("/me")
def get_my_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    department = (
        db.query(Department)
        .filter(Department.id == current_user.department_id)
        .first()
        if current_user.department_id else None
    )
    team = (
        db.query(Team)
        .filter(Team.id == current_user.team_id)
        .first()
        if current_user.team_id else None
    )

    return {
        "id": current_user.id,
        "full_name": current_user.full_name,
        "email": current_user.email,
        "role": current_user.role.name,
        "role_id": current_user.role_id,
        "is_active": current_user.is_active,
        "department_id": current_user.department_id,
        "department_name": department.name if department else None,
        "team_id": current_user.team_id,
        "team_name": team.name if team else None,
        "approval_status": current_user.approval_status,
        "is_main_super_admin": bool(getattr(current_user, "is_main_super_admin", False)),
        "is_delegated_super_admin": bool(getattr(current_user, "is_delegated_super_admin", False)),
        "admin_permissions": current_user.admin_permissions or [],
        "force_password_change": bool(getattr(current_user, "force_password_change", False)),
    }
