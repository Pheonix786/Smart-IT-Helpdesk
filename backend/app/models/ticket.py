from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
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

    created_by = Column(Integer, ForeignKey("users.id"), nullable=False)

    assigned_to = Column(Integer, ForeignKey("users.id"), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())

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

    comments = relationship("Comment", back_populates="ticket")

    history = relationship("TicketHistory", back_populates="ticket")