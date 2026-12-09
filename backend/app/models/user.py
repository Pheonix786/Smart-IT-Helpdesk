from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(100), nullable=False)
    email = Column(String(150), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    role_id = Column(Integer, ForeignKey("roles.id"), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    # Phase 10: department-aware account management.
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=True, index=True)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=True, index=True)
    approval_status = Column(
        String(20), nullable=False, default="pending", server_default="pending"
    )

    # Phase 11: privileged account identity. These flags are assigned only by the
    # one-time bootstrap / trusted backend administration workflows.
    is_main_super_admin = Column(Boolean, nullable=False, default=False, server_default="0")
    is_delegated_super_admin = Column(Boolean, nullable=False, default=False, server_default="0")
    admin_permissions = Column(JSON, nullable=True)
    force_password_change = Column(Boolean, nullable=False, default=False, server_default="0")
    password_reset_at = Column(DateTime(timezone=True), nullable=True)

    # Optional account-recovery fields. Run the Phase 8 migration on existing databases.
    security_question = Column(String(255), nullable=True)
    security_answer_hash = Column(String(255), nullable=True)

    role = relationship("Role", back_populates="users")
    department = relationship("Department", back_populates="users")
    team = relationship("Team", back_populates="users")
    tickets_created = relationship("Ticket", foreign_keys="Ticket.created_by", back_populates="creator")
    tickets_assigned = relationship("Ticket", foreign_keys="Ticket.assigned_to", back_populates="technician")
    comments = relationship("Comment", back_populates="user")
    ticket_history = relationship("TicketHistory", back_populates="changed_by_user")
