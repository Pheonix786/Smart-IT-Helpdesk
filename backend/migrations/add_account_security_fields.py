"""Add recovery columns to the existing MySQL users table. Run from backend: python migrations/add_account_security_fields.py"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import inspect, text
from app.database import engine


def main():
    existing = {column["name"] for column in inspect(engine).get_columns("users")}
    statements = []
    if "security_question" not in existing:
        statements.append("ALTER TABLE users ADD COLUMN security_question VARCHAR(255) NULL")
    if "security_answer_hash" not in existing:
        statements.append("ALTER TABLE users ADD COLUMN security_answer_hash VARCHAR(255) NULL")
    if not statements:
        print("Account security columns already exist. No changes made.")
        return
    with engine.begin() as connection:
        for statement in statements:
            connection.execute(text(statement))
    print("Account security columns added successfully.")


if __name__ == "__main__":
    main()
