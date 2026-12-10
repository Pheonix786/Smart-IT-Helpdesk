"""Phase 12: create Knowledge Base article and feedback tables.

Run from the backend directory:
    python -m migrations.add_knowledge_base

Safe to rerun. Existing application tables and records are not modified.
"""
from sqlalchemy import inspect
from app.database import engine, Base
from app.models.user import User  # Ensure referenced users table is registered in Base.metadata.
from app.models.knowledge_article import KnowledgeArticle, KnowledgeFeedback


def run_migration():
    existing = set(inspect(engine).get_table_names())
    new_tables = [
        table for table in (KnowledgeArticle.__table__, KnowledgeFeedback.__table__)
        if table.name not in existing
    ]
    if not new_tables:
        print("Knowledge Base tables already exist. No changes made.")
        return
    Base.metadata.create_all(bind=engine, tables=new_tables)
    print("Phase 12 migration completed.")
    print("Created tables:", ", ".join(table.name for table in new_tables))
    print("Existing users, tickets, departments and teams were not modified.")


if __name__ == "__main__":
    run_migration()
