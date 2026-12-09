
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


# Employee details included in ticket response
class TicketCreatorResponse(BaseModel):
    id: int
    full_name: str
    email: str

    model_config = ConfigDict(from_attributes=True)


# Technician details included in ticket response
class TicketTechnicianResponse(BaseModel):
    id: int
    full_name: str

    model_config = ConfigDict(from_attributes=True)


# Employee creates a ticket
class TicketCreate(BaseModel):

    title: str = Field(min_length=5, max_length=150)

    description: str = Field(min_length=10)

    category: Literal[
        "hardware",
        "software",
        "network",
        "account",
        "security",
        "other"
    ] = "other"

    priority: Literal[
        "low",
        "medium",
        "high",
        "critical"
    ] = "medium"


# Admin assigns ticket to technician
class TicketAssign(BaseModel):

    technician_id: int = Field(gt=0)


# Technician updates ticket status
class TicketStatusUpdate(BaseModel):

    status: Literal[
        "open",
        "in_progress",
        "on_hold",
        "resolved",
        "closed"
    ]


# Ticket API response
class TicketResponse(BaseModel):

    id: int
    title: str
    description: str
    category: str
    priority: str
    status: str

    created_by: int
    assigned_to: int | None

    # Employee who raised the ticket
    creator: TicketCreatorResponse | None = None

    # Actual assigned technician details
    technician: TicketTechnicianResponse | None = None

    created_at: datetime
    updated_at: datetime | None

    # SLA information
    sla_policy_id: int | None = None

    response_due_at: datetime | None = None
    resolution_due_at: datetime | None = None
    first_response_at: datetime | None = None

    sla_response_breached_at: datetime | None = None
    sla_resolution_breached_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


# AI category prediction request (does not create or modify a ticket)
class TicketAIPredictRequest(BaseModel):
    title: str = Field(min_length=5, max_length=150)
    description: str = Field(min_length=10)
