
from datetime import datetime, timezone

from apscheduler.schedulers.background import BackgroundScheduler

from app.database import SessionLocal
from app.models.ticket import Ticket


def check_sla_breaches():
    db = SessionLocal()

    try:
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        # Find tickets whose response deadline has passed
        overdue_responses = db.query(Ticket).filter(
            Ticket.response_due_at.isnot(None),
            Ticket.response_due_at < now,
            Ticket.first_response_at.is_(None),
            Ticket.sla_response_breached_at.is_(None)
        ).all()

        for ticket in overdue_responses:
            ticket.sla_response_breached_at = now

        # Find tickets whose resolution deadline has passed
        overdue_resolutions = db.query(Ticket).filter(
            Ticket.resolution_due_at.isnot(None),
            Ticket.resolution_due_at < now,
            ~Ticket.status.in_(["resolved", "closed"]),
            Ticket.sla_resolution_breached_at.is_(None)
        ).all()

        for ticket in overdue_resolutions:
            ticket.sla_resolution_breached_at = now

        db.commit()

        print(
            f"[SLA Monitor] Checked at {now} | "
            f"Response breaches: {len(overdue_responses)} | "
            f"Resolution breaches: {len(overdue_resolutions)}"
        )

    except Exception as error:
        db.rollback()
        print(f"[SLA Monitor Error] {error}")

    finally:
        db.close()


scheduler = BackgroundScheduler(timezone="UTC")


def start_sla_monitor():
    if not scheduler.running:
        scheduler.add_job(
            check_sla_breaches,
            trigger="interval",
            seconds=60,
            id="sla_breach_monitor",
            replace_existing=True,
            max_instances=1
        )

        scheduler.start()


def stop_sla_monitor():
    if scheduler.running:
        scheduler.shutdown(wait=False)
