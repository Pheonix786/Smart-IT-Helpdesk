
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, require_roles
from app.models.user import User
from app.models.role import Role
from app.schemas.admin import (
    RoleUpdate,
    UserStatusUpdate,
    AdminUserResponse
)

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


# Admin Dashboard
@router.get("/dashboard")
def admin_dashboard(
    current_user: User = Depends(require_roles("admin"))
):
    return {
        "message": "Welcome to Admin Dashboard",
        "logged_in_user": current_user.full_name,
        "role": current_user.role.name
    }


# 1. View all registered users
@router.get(
    "/users",
    response_model=list[AdminUserResponse]
)
def get_all_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    users = db.query(User).order_by(User.id).all()

    return users


# 2. Change user role
@router.patch(
    "/users/{user_id}/role",
    response_model=AdminUserResponse
)
def update_user_role(
    user_id: int,
    role_data: RoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    new_role_name = role_data.role_name.strip().lower()

    new_role = db.query(Role).filter(
        Role.name == new_role_name
    ).first()

    if not new_role:
        raise HTTPException(
            status_code=404,
            detail="Role not found"
        )

    # Prevent changing the current admin's own role
    if user.id == current_user.id and new_role_name != "admin":
        raise HTTPException(
            status_code=400,
            detail="You cannot change your own admin role"
        )

    # Prevent removing the last active admin
    if user.role.name == "admin" and new_role_name != "admin":
        active_admins = db.query(User).join(Role).filter(
            Role.name == "admin",
            User.is_active == True
        ).count()

        if active_admins <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot remove the last active admin"
            )

    user.role_id = new_role.id

    db.commit()
    db.refresh(user)

    return user


# 3. Activate or deactivate user account
@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserResponse
)
def update_user_status(
    user_id: int,
    status_data: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found"
        )

    # Prevent admin from deactivating their own account
    if user.id == current_user.id and not status_data.is_active:
        raise HTTPException(
            status_code=400,
            detail="You cannot deactivate your own account"
        )

    # Prevent deactivating the last active admin
    if user.role.name == "admin" and not status_data.is_active:
        active_admins = db.query(User).join(Role).filter(
            Role.name == "admin",
            User.is_active == True
        ).count()

        if active_admins <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot deactivate the last active admin"
            )

    user.is_active = status_data.is_active

    db.commit()
    db.refresh(user)

    return user
