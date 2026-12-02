
from app.database import SessionLocal
from app.models.email_domain import EmailDomain

db = SessionLocal()

domains = ["gmail.com", "timscdr.com"]

try:
    for domain in domains:
        existing = db.query(EmailDomain).filter(
            EmailDomain.domain == domain
        ).first()

        if not existing:
            db.add(EmailDomain(domain=domain))

    db.commit()
    print("Allowed email domains configured!")

except Exception as error:
    db.rollback()
    print("Error:", error)

finally:
    db.close()
