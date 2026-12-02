from app.database import SessionLocal
from app.models import Role

db = SessionLocal()

roles = [
    ("admin", "Full system access"),
    ("technician", "Manage assigned tickets"),
    ("employee", "Create support tickets")
]

try:
    for name, description in roles:
        existing_role = db.query(Role).filter(
            Role.name == name
        ).first()

        if not existing_role:
            db.add(Role(name=name, description=description))

    db.commit()
    print("Roles created successfully!")

except Exception as error:
    db.rollback()
    print("Error:", error)

finally:
    db.close()