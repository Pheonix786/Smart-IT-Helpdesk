from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.user import User
from app.models.role import Role
from app.models.email_domain import EmailDomain
from app.schemas.user import UserRegister, UserResponse, UserLogin, TokenResponse
from app.schemas.security import ChangePasswordRequest, SecurityQuestionUpdate, ForgotPasswordRequest
from app.core.security import hash_password, verify_password, create_access_token
from app.core.dependencies import get_current_user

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


@router.post("/register", response_model=UserResponse)
def register_user(user_data: UserRegister, db: Session = Depends(get_db)):
    email = user_data.email.lower().strip()
    domain = email.rsplit("@", 1)[-1]
    allowed_domain = db.query(EmailDomain).filter(
        EmailDomain.domain == domain, EmailDomain.is_active.is_(True)
    ).first()
    if not allowed_domain:
        raise HTTPException(status_code=403, detail="Registration is not allowed for this email domain")

    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=409, detail="Email already registered")

    employee_role = db.query(Role).filter(Role.name == "employee").first()
    if not employee_role:
        raise HTTPException(status_code=500, detail="Employee role is not configured")

    new_user = User(
        full_name=user_data.full_name,
        email=email,
        hashed_password=hash_password(user_data.password),
        role_id=employee_role.id,
    )
    db.add(new_user)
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
    token = create_access_token(data={"sub": str(user.id), "role": user.role.name})
    return {"access_token": token, "token_type": "bearer"}


@router.put("/change-password")
def change_password(payload: ChangePasswordRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    managed_user = db.query(User).filter(User.id == current_user.id).first()
    if not managed_user or not verify_password(payload.current_password, managed_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if verify_password(payload.new_password, managed_user.hashed_password):
        raise HTTPException(status_code=400, detail="New password must be different from the current password")
    managed_user.hashed_password = hash_password(payload.new_password)
    db.commit()
    return {"message": "Password changed successfully"}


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
