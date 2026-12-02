
from app.database import SessionLocal
from app.models.user import User
from app.core.security import hash_password

db = SessionLocal()

try:
    user = db.query(User).filter(
        User.email == "himanshu@test.com"
    ).first()

    if not user:
        print("User not found!")
    else:
        new_password = input("Enter your new password: ")

        if len(new_password) < 8:
            print("Password must be at least 8 characters!")
        else:
            user.hashed_password = hash_password(new_password)
            db.commit()
            print("Password reset successfully!")

finally:
    db.close()
