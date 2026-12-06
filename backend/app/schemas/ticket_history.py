
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TicketHistoryResponse(BaseModel):
    id: int
    ticket_id: int
    changed_by: int
    old_status: str | None
    new_status: str
    changed_at: datetime

    model_config = ConfigDict(from_attributes=True)
