
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.sql import func

from app.database import Base


class EmailDomain(Base):

    __tablename__ = "allowed_email_domains"

    id = Column(Integer, primary_key=True, index=True)

    domain = Column(String(255), unique=True, nullable=False)

    is_active = Column(Boolean, default=True, nullable=False)

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )
