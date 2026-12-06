
from app.database import Base, engine

# Import all models so SQLAlchemy knows about them
from app.models import (
    Role,
    User,
    Ticket,
    Comment,
    TicketHistory,
    EmailDomain,
    SLAPolicy,
    Notification,
    TechnicianSkill,
)

try:
    Base.metadata.create_all(bind=engine)
    print("All database tables created successfully!")

except Exception as error:
    print("Database table creation failed:", error)
