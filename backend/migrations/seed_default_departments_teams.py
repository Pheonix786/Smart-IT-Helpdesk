"""Seed a practical default company structure for Smart IT Helpdesk.

Run from the backend directory:
    python migrations/seed_default_departments_teams.py

Safe to re-run: existing departments and teams are preserved; missing entries are added.
"""
import sys
from pathlib import Path

# Make `app` importable when this script is run directly from the migrations folder.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import func
from app.database import SessionLocal
from app.models.department import Department
from app.models.team import Team

DEFAULT_STRUCTURE = {
    "IT": {
        "description": "Information technology, infrastructure and internal technical support.",
        "teams": [
            "Helpdesk",
            "Network Support",
            "System Administration",
            "Cybersecurity",
            "Software Support",
        ],
    },
    "Human Resources": {
        "description": "People operations, recruitment, payroll coordination and employee development.",
        "teams": ["Recruitment", "Payroll", "Employee Relations", "Learning and Development"],
    },
    "Finance & Accounts": {
        "description": "Financial operations, accounting, taxation and audit coordination.",
        "teams": ["Accounts Payable", "Accounts Receivable", "Taxation", "Audit"],
    },
    "Sales": {
        "description": "Sales operations, customer acquisition and account management.",
        "teams": ["Inside Sales", "Field Sales", "Account Management", "Sales Operations"],
    },
    "Marketing": {
        "description": "Brand, content, digital marketing and market communication.",
        "teams": ["Digital Marketing", "Content and Communications", "SEO", "Brand Management"],
    },
    "Operations": {
        "description": "Business operations, procurement, facilities and logistics.",
        "teams": ["Administration", "Procurement", "Facilities", "Logistics"],
    },
    "Customer Support": {
        "description": "Customer service, technical assistance and escalations.",
        "teams": ["Customer Service", "Technical Support", "Escalations", "Quality Assurance"],
    },
    "Research & Development": {
        "description": "Product research, development, testing and innovation.",
        "teams": ["Product Development", "Quality Testing", "Research", "Innovation"],
    },
    "Legal & Compliance": {
        "description": "Legal affairs, regulatory compliance and organisational risk.",
        "teams": ["Legal Affairs", "Regulatory Compliance", "Risk Management"],
    },
}


def main():
    db = SessionLocal()
    added_departments = 0
    added_teams = 0
    try:
        for department_name, config in DEFAULT_STRUCTURE.items():
            department = db.query(Department).filter(
                func.lower(Department.name) == department_name.lower()
            ).first()

            if department is None:
                department = Department(
                    name=department_name,
                    description=config["description"],
                    is_active=True,
                )
                db.add(department)
                db.flush()
                added_departments += 1
            elif not department.description:
                department.description = config["description"]

            for team_name in config["teams"]:
                team = db.query(Team).filter(
                    Team.department_id == department.id,
                    func.lower(Team.name) == team_name.lower(),
                ).first()
                if team is None:
                    db.add(Team(
                        department_id=department.id,
                        name=team_name,
                        description=f"{team_name} team under {department.name}.",
                        is_active=True,
                    ))
                    added_teams += 1

        db.commit()
        total_departments = db.query(Department).count()
        total_teams = db.query(Team).count()
        print("Default department and team setup completed successfully.")
        print(f"New departments added: {added_departments}")
        print(f"New teams added: {added_teams}")
        print(f"Total departments in database: {total_departments}")
        print(f"Total teams in database: {total_teams}")
        print("Existing departments, teams and user assignments were preserved.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
