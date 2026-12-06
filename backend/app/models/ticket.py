
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Ticket(Base):

    __tablename__ = "tickets"

    id = Column(Integer, primary_key=True, index=True)

    title = Column(String(150), nullable=False)

    description = Column(Text, nullable=False)

    category = Column(String(50), default="other")

    priority = Column(String(20), default="medium")

    status = Column(String(30), default="open")

    created_by = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    assigned_to = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=True
    )

    # SLA policy applied when ticket is created
    sla_policy_id = Column(
        Integer,
        ForeignKey("sla_policies.id"),
        nullable=True
    )

    # SLA deadlines (UTC)
    response_due_at = Column(DateTime, nullable=True)

    resolution_due_at = Column(DateTime, nullable=True)

    # Actual response timestamp (UTC)
    first_response_at = Column(DateTime, nullable=True)

    # SLA breach timestamps (UTC)
    sla_response_breached_at = Column(
        DateTime,
        nullable=True
    )

    sla_resolution_breached_at = Column(
        DateTime,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    updated_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now()
    )

    creator = relationship(
        "User",
        foreign_keys=[created_by],
        back_populates="tickets_created"
    )

    technician = relationship(
        "User",
        foreign_keys=[assigned_to],
        back_populates="tickets_assigned"
    )

    comments = relationship(
        "Comment",
        back_populates="ticket"
    )

    history = relationship(
        "TicketHistory",
        back_populates="ticket"
    )

    sla_policy = relationship(
        "SLAPolicy",
        back_populates="tickets"
    )
