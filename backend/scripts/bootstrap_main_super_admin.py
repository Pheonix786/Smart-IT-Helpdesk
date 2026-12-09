"""One-time bootstrap for the Main Super Admin (Root Owner).

Run from the backend directory after the Phase 11A migration:
    python scripts/bootstrap_main_super_admin.py --email existing-admin@company.com

This script promotes an existing, active, approved Admin account. It never creates
or prints credentials and does not change the account's existing password.
"""

import argparse
import os
import sys

from sqlalchemy.orm import joinedload

# Import the application module first so every model referenced by SQLAlchemy
# relationships (Department, Team, Ticket, Comment, TicketHistory, etc.) is
# registered before the first ORM query configures the User mapper.
import app.main  # noqa: F401

from app.database import SessionLocal
from app.models.user import User


def main() -> int:
    parser = argparse.ArgumentParser(description="One-time Main Super Admin bootstrap")
    parser.add_argument(
        "--email",
        required=True,
        help="Email of the existing Admin account to promote",
    )
    args = parser.parse_args()

    configured_db = (os.getenv("DB_NAME") or "").strip()
    if configured_db != "smart_it_helpdesk":
        print("ABORTED: DB_NAME must be exactly 'smart_it_helpdesk'. Check backend/.env.")
        return 2

    email = args.email.strip().lower()
    db = SessionLocal()
    try:
        existing_root = (
            db.query(User)
            .filter(User.is_main_super_admin.is_(True))
            .first()
        )
        if existing_root:
            print(
                "ABORTED: Main Super Admin is already configured for "
                f"{existing_root.email}."
            )
            return 2

        account = (
            db.query(User)
            .options(joinedload(User.role))
            .filter(User.email == email)
            .with_for_update()
            .first()
        )
        if not account:
            print("ABORTED: No existing account found for that email.")
            return 2
        if not account.role or account.role.name != "admin":
            print("ABORTED: The selected account must already have the Admin role.")
            return 2
        if not account.is_active or account.approval_status != "approved":
            print("ABORTED: The selected Admin account must be active and approved.")
            return 2

        print("\nYou are about to make this account the permanent Main Super Admin:")
        print(f"Name : {account.full_name}")
        print(f"Email: {account.email}")
        print("This is a one-time operation. The existing password will not change.")
        confirmation = input("Type PROMOTE ROOT to continue: ").strip()
        if confirmation != "PROMOTE ROOT":
            print("Cancelled. No changes were made.")
            return 1

        account.is_main_super_admin = True
        account.is_delegated_super_admin = False
        account.admin_permissions = None
        db.commit()

        print("\nMain Super Admin bootstrap completed successfully.")
        print("Sign in using the existing account credentials.")
        return 0
    except Exception as exc:
        db.rollback()
        print(f"Bootstrap failed: {type(exc).__name__}: {exc}")
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    sys.exit(main())
