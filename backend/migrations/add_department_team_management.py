"""
Phase 10A migration. Run from backend:
    python migrations/add_department_team_management.py

Safe to re-run. Existing users are preserved and marked approved.
"""
from sqlalchemy import inspect, text

from app.database import Base, engine
from app.models.department import Department
from app.models.team import Team
from app.models.user import User


def main():
    # Create only the new tables; leave existing tables untouched.
    Base.metadata.create_all(bind=engine, tables=[Department.__table__, Team.__table__])

    inspector = inspect(engine)
    columns = {column["name"] for column in inspector.get_columns("users")}

    with engine.begin() as connection:
        if "department_id" not in columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN department_id INT NULL"
            ))
        if "team_id" not in columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN team_id INT NULL"
            ))
        if "approval_status" not in columns:
            connection.execute(text(
                "ALTER TABLE users ADD COLUMN approval_status "
                "VARCHAR(20) NOT NULL DEFAULT 'approved'"
            ))
            connection.execute(text(
                "ALTER TABLE users ALTER approval_status SET DEFAULT 'pending'"
            ))

    inspector = inspect(engine)
    foreign_keys = {fk.get("name") for fk in inspector.get_foreign_keys("users")}
    with engine.begin() as connection:
        if "fk_users_department_id_departments" not in foreign_keys:
            connection.execute(text(
                "ALTER TABLE users ADD CONSTRAINT fk_users_department_id_departments "
                "FOREIGN KEY (department_id) REFERENCES departments(id)"
            ))
        if "fk_users_team_id_teams" not in foreign_keys:
            connection.execute(text(
                "ALTER TABLE users ADD CONSTRAINT fk_users_team_id_teams "
                "FOREIGN KEY (team_id) REFERENCES teams(id)"
            ))

    inspector = inspect(engine)
    indexes = {index["name"] for index in inspector.get_indexes("users")}
    with engine.begin() as connection:
        if "ix_users_department_id" not in indexes:
            connection.execute(text(
                "CREATE INDEX ix_users_department_id ON users (department_id)"
            ))
        if "ix_users_team_id" not in indexes:
            connection.execute(text(
                "CREATE INDEX ix_users_team_id ON users (team_id)"
            ))

    print("Phase 10A migration completed successfully.")
    print("Existing users remain approved; department/team fields are nullable.")


if __name__ == "__main__":
    main()
