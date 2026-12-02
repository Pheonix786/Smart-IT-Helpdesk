
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import SessionLocal
from app.models.user import User
from app.models.role import Role
from app.schemas.user import UserRegister, UserResponse
from app.core.security import hash_password
from app.models.email_domain import EmailDomain
from app.schemas.user import UserLogin, TokenResponse
from app.core.security import verify_password, create_access_token

router = APIRouter(prefix="/auth", tags=["Authentication"])


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@router.post("/register", response_model=UserResponse)
def register_user(user_data: UserRegister, db: Session = Depends(get_db)):

    email = user_data.email.lower().strip()

    domain = email.rsplit("@", 1)[-1]

    allowed_domain = db.query(EmailDomain).filter(
        EmailDomain.domain == domain,
        EmailDomain.is_active == True
    ).first()

    if not allowed_domain:
        raise HTTPException(
            status_code=403,
            detail="Registration is not allowed for this email domain"
        )
    # Check if email already exists
    existing_user = db.query(User).filter(
        User.email == user_data.email
    ).first()

    if existing_user:
        existing_user = db.query(User).filter(
            User.email == email
        ).first()
        raise HTTPException(
            status_code=400,
            detail="Email already registered"
        )

    # Find the default employee role
    employee_role = db.query(Role).filter(
        Role.name == "employee"
    ).first()

    if not employee_role:
        raise HTTPException(
            status_code=500,
            detail="Employee role is not configured"
        )

    # Hash the password
    hashed_password = hash_password(user_data.password)

    # Create user
    new_user = User(
        full_name=user_data.full_name,
        email=email,
        hashed_password=hashed_password,
        role_id=employee_role.id
        
    )

    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user


@router.post("/login", response_model=TokenResponse)
def login_user(user_data: UserLogin, db: Session = Depends(get_db)):

    # Find user by email
    user = db.query(User).filter(
        User.email == user_data.email.lower().strip()
    ).first()

    # Check user existence
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    # Check password
    if not verify_password(
        user_data.password,
        user.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password"
        )

    # Check account status
    if not user.is_active:
        raise HTTPException(
            status_code=403,
            detail="Your account is inactive"
        )

    # Generate JWT
    access_token = create_access_token(
        data={
            "sub": str(user.id),
            "role": user.role.name
        }
    )

    return {
        "access_token": access_token,
        "token_type": "bearer"
    }
