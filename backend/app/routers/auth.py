from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.user import User
from app.models.role import Role
from app.models.email_domain import EmailDomain
from app.models.department import Department
from app.models.team import Team
from app.schemas.user import UserRegister, UserResponse, UserLogin, TokenResponse
from app.schemas.security import ChangePasswordRequest, SecurityQuestionUpdate, ForgotPasswordRequest
from app.core.security import hash_password, verify_password, create_access_token
from app.core.dependencies import get_current_user
from app.services.notification_service import notify_users
from datetime import datetime

router = APIRouter(prefix="/auth", tags=["Authentication"])

ALLOWED_SECURITY_QUESTIONS = {
    "What was the name of your first school?",
    "What was the name of your first pet?",
    "In which city were you born?",
    "What is the name of your favourite teacher?",
    "What was your childhood nickname?",
}


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def normalize_security_answer(answer: str) -> str:
    return " ".join(answer.casefold().split())


@router.get("/departments")
def get_registration_departments(db: Session = Depends(get_db)):
    """Public list used by the employee registration form."""
    return db.query(Department).filter(
        Department.is_active.is_(True)
    ).order_by(Department.name.asc()).all()


@router.get("/departments/{department_id}/teams")
def get_registration_teams(department_id: int, db: Session = Depends(get_db)):
    """Return active teams belonging to the selected active department."""
    department = db.query(Department).filter(
        Department.id == department_id,
        Department.is_active.is_(True)
    ).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found or inactive")

    return db.query(Team).filter(
        Team.department_id == department_id,
        Team.is_active.is_(True)
    ).order_by(Team.name.asc()).all()


def validate_department_team(db: Session, department_id: int, team_id: int):
    department = db.query(Department).filter(
        Department.id == department_id,
        Department.is_active.is_(True)
    ).first()
    if not department:
        raise HTTPException(status_code=400, detail="Please select an active department")

    team = db.query(Team).filter(
        Team.id == team_id,
        Team.department_id == department_id,
        Team.is_active.is_(True)
    ).first()
    if not team:
        raise HTTPException(
            status_code=400,
            detail="Please select an active team belonging to the selected department"
        )


@router.post("/register", response_model=UserResponse)
def register_user(user_data: UserRegister, db: Session = Depends(get_db)):
    email = str(user_data.email).lower().strip()
    domain = email.rsplit("@", 1)[-1]
    allowed_domain = db.query(EmailDomain).filter(
        EmailDomain.domain == domain, EmailDomain.is_active.is_(True)
    ).first()
    if not allowed_domain:
        raise HTTPException(status_code=403, detail="Registration is not allowed for this email domain")

    validate_department_team(db, user_data.department_id, user_data.team_id)

    employee_role = db.query(Role).filter(Role.name == "employee").first()
    if not employee_role:
        raise HTTPException(status_code=500, detail="Employee role is not configured")

    existing_user = db.query(User).filter(User.email == email).first()
    if existing_user:
        # Rejected applicants can correct their details and submit again using
        # the same credentials. Pending/approved accounts cannot be duplicated.
        if existing_user.approval_status != "rejected":
            raise HTTPException(status_code=409, detail="Email already registered")
        if not verify_password(user_data.password, existing_user.hashed_password):
            raise HTTPException(status_code=401, detail="Invalid email or password for resubmission")

        existing_user.full_name = user_data.full_name.strip()
        existing_user.department_id = user_data.department_id
        existing_user.team_id = user_data.team_id
        existing_user.approval_status = "pending"
        existing_user.is_active = True
        admin_ids = [
            row[0] for row in db.query(User.id).join(Role).filter(
                Role.name == "admin",
                User.is_active.is_(True),
            ).all()
        ]
        notify_users(
            db=db,
            user_ids=admin_ids,
            title="Employee registration submitted",
            message=f"{existing_user.full_name} resubmitted an employee registration for administrator review.",
            notification_type="registration_pending",
            dedupe_key=f"registration-resubmitted:{existing_user.id}:{datetime.utcnow().timestamp()}",
        )
        db.commit()
        db.refresh(existing_user)
        return existing_user

    new_user = User(
        full_name=user_data.full_name.strip(),
        email=email,
        hashed_password=hash_password(user_data.password),
        role_id=employee_role.id,
        department_id=user_data.department_id,
        team_id=user_data.team_id,
        approval_status="pending",
        is_active=True
    )
    db.add(new_user)
    db.flush()

    admin_ids = [
        row[0] for row in db.query(User.id).join(Role).filter(
            Role.name == "admin",
            User.is_active.is_(True),
        ).all()
    ]
    notify_users(
        db=db,
        user_ids=admin_ids,
        title="New employee registration",
        message=f"{new_user.full_name} submitted an employee registration. Review the department and team details.",
        notification_type="registration_pending",
        dedupe_key=f"registration-submitted:{new_user.id}:{datetime.utcnow().timestamp()}",
    )
    db.commit()
    db.refresh(new_user)
    return new_user


@router.post("/login", response_model=TokenResponse)
def login_user(user_data: UserLogin, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == user_data.email.lower().strip()).first()
    if not user or not verify_password(user_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Your account is inactive")
    if user.approval_status == "pending":
        raise HTTPException(status_code=403, detail="Your registration is awaiting administrator approval")
    if user.approval_status == "rejected":
        raise HTTPException(status_code=403, detail="Your registration was rejected. Correct your details and submit again.")
    if user.approval_status != "approved":
        raise HTTPException(status_code=403, detail="Your account is not approved")
    token = create_access_token(data={"sub": str(user.id), "role": user.role.name})
    return {"access_token": token, "token_type": "bearer", "password_change_required": bool(getattr(user, "force_password_change", False))}


@router.put("/change-password")
def change_password(payload: ChangePasswordRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    managed_user = db.query(User).filter(User.id == current_user.id).first()
    if not managed_user or not verify_password(payload.current_password, managed_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if verify_password(payload.new_password, managed_user.hashed_password):
        raise HTTPException(status_code=400, detail="New password must be different from the current password")
    managed_user.hashed_password = hash_password(payload.new_password)
    managed_user.force_password_change = False
    db.commit()
    return {"message": "Password changed successfully", "password_change_required": False}


@router.get("/security-question/me")
def get_my_security_question(current_user: User = Depends(get_current_user)):
    return {"security_question": current_user.security_question}


@router.put("/security-question")
def update_security_question(payload: SecurityQuestionUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    managed_user = db.query(User).filter(User.id == current_user.id).first()
    if not managed_user or not verify_password(payload.current_password, managed_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if payload.security_question not in ALLOWED_SECURITY_QUESTIONS:
        raise HTTPException(status_code=422, detail="Please select a valid security question")
    normalized = normalize_security_answer(payload.security_answer)
    if len(normalized) < 2:
        raise HTTPException(status_code=422, detail="Security answer must contain at least 2 characters")
    managed_user.security_question = payload.security_question
    managed_user.security_answer_hash = hash_password(normalized)
    db.commit()
    return {"message": "Security question saved successfully", "security_question": managed_user.security_question}


@router.get("/security-question")
def get_recovery_question(email: str = Query(..., min_length=5, max_length=150), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == email.lower().strip(), User.is_active.is_(True)).first()
    if not user or not user.security_question or not user.security_answer_hash:
        raise HTTPException(status_code=404, detail="No recovery question is configured for this account")
    return {"security_question": user.security_question}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip(), User.is_active.is_(True)).first()
    if not user or not user.security_question or not user.security_answer_hash:
        raise HTTPException(status_code=400, detail="Unable to verify account recovery details")
    if not verify_password(normalize_security_answer(payload.security_answer), user.security_answer_hash):
        raise HTTPException(status_code=400, detail="Security answer is incorrect")
    if verify_password(payload.new_password, user.hashed_password):
        raise HTTPException(status_code=400, detail="New password must be different from the current password")
    user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password reset successfully. Please sign in with your new password."}
