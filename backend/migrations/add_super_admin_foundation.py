"""Phase 11A: add Main/Delegated Super Admin identity fields.

Run from the backend directory:
    python -m migrations.add_super_admin_foundation

The migration is idempotent and does not assign any Super Admin account.
Use the separate one-time bootstrap script after this migration.
"""

from sqlalchemy import inspect, text
from app.database import engine

COLUMNS = {
    "is_main_super_admin": "BOOLEAN NOT NULL DEFAULT FALSE",
    "is_delegated_super_admin": "BOOLEAN NOT NULL DEFAULT FALSE",
    "admin_permissions": "JSON NULL",
}


def run_migration():
    inspector = inspect(engine)
    if "users" not in inspector.get_table_names():
        raise RuntimeError("The users table was not found. Run the existing database setup first.")

    existing = {column["name"] for column in inspector.get_columns("users")}
    with engine.begin() as connection:
        for name, definition in COLUMNS.items():
            if name not in existing:
                connection.execute(text(f"ALTER TABLE users ADD COLUMN {name} {definition}"))
                print(f"Added users.{name}")
            else:
                print(f"users.{name} already exists; skipped")

    print("Phase 11A database migration completed. No account has been promoted yet.")


if __name__ == "__main__":
    run_migration()
