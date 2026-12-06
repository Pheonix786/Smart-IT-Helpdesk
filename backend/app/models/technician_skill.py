from sqlalchemy import Column, ForeignKey, Integer, String, UniqueConstraint
from app.database import Base


class TechnicianSkill(Base):
    __tablename__ = "technician_skills"
    __table_args__ = (
        UniqueConstraint("technician_id", "skill", name="uq_technician_skill"),
    )

    id = Column(Integer, primary_key=True, index=True)
    technician_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    skill = Column(String(50), nullable=False)
