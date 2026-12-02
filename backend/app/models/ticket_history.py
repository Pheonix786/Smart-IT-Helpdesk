from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class TicketHistory(Base):

    __tablename__ = "ticket_history"

    id = Column(Integer, primary_key=True, index=True)

    ticket_id = Column(Integer, ForeignKey("tickets.id"), nullable=False)

    changed_by = Column(Integer, ForeignKey("users.id"), nullable=False)

    old_status = Column(String(30))

    new_status = Column(String(30), nullable=False)

    changed_at = Column(DateTime(timezone=True), server_default=func.now())

    ticket = relationship("Ticket", back_populates="history")

    changed_by_user = relationship("User", back_populates="ticket_history")