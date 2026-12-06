from sqlalchemy.orm import Session

from app.models.role import Role
from app.models.user import User
from app.models.ticket import Ticket
from app.models.technician_skill import TechnicianSkill


ACTIVE_STATUSES = {"open", "in_progress", "on_hold"}
COMPLETED_STATUSES = {"resolved", "closed"}

# Canonical skills managed by administrators.
SKILL_CATALOG = [
    "hardware",
    "software",
    "network",
    "security",
    "database",
    "account_access",
    "email",
    "operating_system",
    "printer",
    "other",
]

# Ticket category aliases allow common category labels to match a skill.
CATEGORY_ALIASES = {
    "hardware": {"hardware", "device", "laptop", "desktop", "printer"},
    "software": {"software", "application", "app", "system", "operating_system"},
    "network": {"network", "internet", "wifi", "connectivity"},
    "security": {"security", "virus", "malware", "phishing"},
    "database": {"database", "db", "sql"},
    "account_access": {"account", "access", "login", "password", "account_access"},
    "email": {"email", "mail", "outlook"},
    "operating_system": {"operating_system", "windows", "linux", "os"},
    "printer": {"printer", "printing"},
    "other": {"other", "general"},
}


def _normalise(value: str | None) -> str:
    return (value or "other").strip().lower().replace(" ", "_").replace("-", "_")


def _skill_matches_category(skill: str, category: str) -> bool:
    skill_key = _normalise(skill)
    category_key = _normalise(category)
    if skill_key == category_key:
        return True
    aliases = CATEGORY_ALIASES.get(skill_key, {skill_key})
    category_aliases = CATEGORY_ALIASES.get(category_key, {category_key})
    return bool(aliases.intersection(category_aliases))


def recommend_technicians(db: Session, target_ticket: Ticket) -> list[dict]:
    """Rank active technicians using declared skills, category history and workload."""
    technicians = (
        db.query(User)
        .join(Role)
        .filter(Role.name == "technician", User.is_active.is_(True))
        .order_by(User.id)
        .all()
    )
    all_tickets = db.query(Ticket).all()
    skill_rows = db.query(TechnicianSkill).all()
    skills_by_technician: dict[int, list[str]] = {}
    for row in skill_rows:
        skills_by_technician.setdefault(row.technician_id, []).append(row.skill)

    category = _normalise(target_ticket.category)
    metrics = []

    for technician in technicians:
        assigned = [
            ticket for ticket in all_tickets
            if ticket.assigned_to == technician.id and ticket.id != target_ticket.id
        ]
        active_count = sum(
            1 for ticket in assigned
            if _normalise(ticket.status) in ACTIVE_STATUSES
        )
        completed_count = sum(
            1 for ticket in assigned
            if _normalise(ticket.status) in COMPLETED_STATUSES
        )
        category_experience = sum(
            1 for ticket in assigned
            if _normalise(ticket.category) == category
            and _normalise(ticket.status) in COMPLETED_STATUSES
        )
        technician_skills = sorted(set(skills_by_technician.get(technician.id, [])))
        matching_skills = [
            skill for skill in technician_skills
            if _skill_matches_category(skill, category)
        ]

        metrics.append({
            "technician_id": technician.id,
            "technician_name": technician.full_name,
            "email": technician.email,
            "skills": technician_skills,
            "matching_skills": matching_skills,
            "has_matching_skill": bool(matching_skills),
            "category_resolved_tickets": category_experience,
            "active_tickets": active_count,
            "total_assigned_tickets": len(assigned),
            "completed_tickets": completed_count,
        })

    if not metrics:
        return []

    max_experience = max(item["category_resolved_tickets"] for item in metrics)
    max_active = max(item["active_tickets"] for item in metrics)

    for item in metrics:
        skill_score = 40 if item["has_matching_skill"] else 0
        expertise_score = (
            item["category_resolved_tickets"] / max_experience * 35
            if max_experience else 0
        )
        workload_score = (1 - item["active_tickets"] / (max_active + 1)) * 25
        item["skill_score"] = round(skill_score, 2)
        item["expertise_score"] = round(expertise_score, 2)
        item["workload_score"] = round(workload_score, 2)
        item["recommendation_score"] = round(
            skill_score + expertise_score + workload_score, 2
        )

        reasons = []
        if item["matching_skills"]:
            reasons.append("Matching skill(s): " + ", ".join(item["matching_skills"]))
        else:
            reasons.append("No matching declared skill; consider assigning manually")
        if item["category_resolved_tickets"]:
            reasons.append(
                f"Resolved {item['category_resolved_tickets']} previous "
                f"{category} ticket(s)"
            )
        else:
            reasons.append(f"No completed {category} ticket history yet")
        reasons.append(f"{item['active_tickets']} currently active ticket(s)")
        item["reasons"] = reasons

    metrics.sort(key=lambda item: (
        -item["recommendation_score"],
        not item["has_matching_skill"],
        -item["category_resolved_tickets"],
        item["active_tickets"],
        item["total_assigned_tickets"],
        item["technician_id"],
    ))
    return metrics
