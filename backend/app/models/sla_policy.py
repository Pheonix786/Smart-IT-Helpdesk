
from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class SLAPolicy(Base):

    __tablename__ = "sla_policies"

    id = Column(Integer, primary_key=True, index=True)

    priority = Column(
        String(20),
        unique=True,
        nullable=False,
        index=True
    )

    response_minutes = Column(
        Integer,
        nullable=False
    )

    resolution_minutes = Column(
        Integer,
        nullable=False
    )

    is_active = Column(
        Boolean,
        default=True,
        nullable=False
    )

    created_at = Column(
        DateTime,
        server_default=func.now()
    )

    updated_at = Column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now()
    )

    tickets = relationship(
        "Ticket",
        back_populates="sla_policy"
    )
