
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from jose import jwt, JWTError

from app.database import SessionLocal
from app.models.user import User
from app.core.security import SECRET_KEY, ALGORITHM


# HTTP Bearer Authentication
security = HTTPBearer(auto_error=False)


# Database dependency
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Get currently authenticated user
def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    # Check whether token was received
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bearer token missing from request",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Check JWT configuration
    if not SECRET_KEY:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="JWT secret is not configured"
        )

    token = credentials.credentials

    # Decode and verify JWT
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("sub")

        if user_id is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User ID missing from token"
            )

        user_id = int(user_id)

    except (JWTError, ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"}
        )

    # Find user in database
    user = db.query(User).filter(
        User.id == user_id
    ).first()

    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found or inactive",
            headers={"WWW-Authenticate": "Bearer"}
        )

    if user.approval_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is not approved for platform access."
        )

    # A temporary password grants access only to the profile bootstrap and
    # password-change endpoint. All business APIs remain blocked until changed.
    if bool(getattr(user, "force_password_change", False)):
        allowed_paths = {"/users/me", "/auth/change-password"}
        if request.url.path not in allowed_paths:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="PASSWORD_CHANGE_REQUIRED"
            )

    return user


from typing import Callable


def require_roles(*allowed_roles: str) -> Callable:
    def role_checker(current_user: User = Depends(get_current_user)):

        if current_user.role.name not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource"
            )

        return current_user

    return role_checker


# Granular permissions for delegated administrators.
# The user record is fetched from the database for every request, so revocations
# take effect on the next API request without relying on JWT permission claims.
def has_admin_permission(user: User, permission: str) -> bool:
    if not user or not user.role or user.role.name != "admin":
        return False

    # Only the Main Super Admin has implicit full access.
    # Every other Admin account must receive permissions explicitly.
    if bool(getattr(user, "is_main_super_admin", False)):
        return True

    permissions = getattr(user, "admin_permissions", None) or []
    if isinstance(permissions, str):
        try:
            import json
            permissions = json.loads(permissions)
        except (TypeError, ValueError):
            return False

    return isinstance(permissions, (list, tuple, set)) and permission in permissions


def assert_admin_permission(user: User, permission: str):
    if not has_admin_permission(user, permission):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You do not have the required permission: {permission}"
        )


def require_admin_permission(permission: str) -> Callable:
    def permission_checker(current_user: User = Depends(get_current_user)):
        if not current_user.role or current_user.role.name != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator access is required."
            )
        assert_admin_permission(current_user, permission)
        return current_user

    return permission_checker


def require_any_admin_permission(*permissions: str) -> Callable:
    def permission_checker(current_user: User = Depends(get_current_user)):
        if not current_user.role or current_user.role.name != "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrator access is required."
            )
        if not any(has_admin_permission(current_user, permission) for permission in permissions):
            required = " or ".join(permissions)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"You need at least one of these permissions: {required}"
            )
        return current_user
    return permission_checker
