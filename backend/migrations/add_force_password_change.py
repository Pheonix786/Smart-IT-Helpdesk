"""Phase 11D: require a password change after an administrator-issued temporary password.

Run from the backend directory:
    python -m migrations.add_force_password_change
"""
from sqlalchemy import inspect, text
from app.database import engine


def run_migration():
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        raise RuntimeError("The users table was not found. Run database setup first.")

    columns = {column["name"] for column in inspector.get_columns("users")}
    statements = []
    if "force_password_change" not in columns:
        statements.append("ALTER TABLE users ADD COLUMN force_password_change BOOLEAN NOT NULL DEFAULT FALSE")
    if "password_reset_at" not in columns:
        statements.append("ALTER TABLE users ADD COLUMN password_reset_at DATETIME NULL")

    if not statements:
        print("Phase 11D password-reset columns already exist; no changes made.")
        return

    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))
    print("Phase 11D migration completed: password reset fields are ready.")


if __name__ == "__main__":
    run_migration()
