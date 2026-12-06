
import csv
from pathlib import Path

from app.database import SessionLocal
from app.models.ticket import Ticket

OUTPUT_FILE = Path(__file__).resolve().parent / "tickets_training_data.csv"

db = SessionLocal()

try:
    tickets = db.query(
        Ticket.title,
        Ticket.description,
        Ticket.category,
        Ticket.priority
    ).all()

    with open(OUTPUT_FILE, "w", newline="", encoding="utf-8-sig") as file:
        writer = csv.writer(file)

        writer.writerow(["title", "description", "category", "priority"])

        for ticket in tickets:
            writer.writerow([
                ticket.title,
                ticket.description,
                ticket.category,
                ticket.priority
            ])

    print(f"Export successful! Total tickets: {len(tickets)}")
    print(f"File saved at: {OUTPUT_FILE}")

finally:
    db.close()
