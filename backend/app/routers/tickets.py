
from datetime import datetime, timezone, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_

from app.core.dependencies import (
    get_db,
    get_current_user,
    require_roles,
    has_admin_permission,
)

from app.models.user import User
from app.models.ticket import Ticket
from app.models.comment import Comment
from app.models.ticket_history import TicketHistory
from app.models.sla_policy import SLAPolicy
from app.models.role import Role
from app.services.notification_service import notify_users

from app.schemas.ticket import (
    TicketCreate,
    TicketAssign,
    TicketStatusUpdate,
    TicketResponse,
    TicketAIPredictRequest,
)
from app.schemas.comment import (
    CommentCreate,
    CommentResponse,
)
from app.schemas.ticket_history import TicketHistoryResponse

router = APIRouter(
    prefix="/tickets",
    tags=["Tickets"],
)

# Shared role-aware ticket access check


def ensure_ticket_access(ticket: Ticket, current_user: User):
    role = current_user.role.name
    if role == "employee":
        allowed = ticket.created_by == current_user.id
    elif role == "technician":
        allowed = ticket.assigned_to == current_user.id or ticket.created_by == current_user.id
    elif role == "admin":
        allowed = (
            bool(getattr(current_user, "is_main_super_admin", False))
            or not bool(getattr(current_user, "is_delegated_super_admin", False))
            or has_admin_permission(current_user, "manage_tickets")
            or has_admin_permission(current_user, "assign_tickets")
        )
    else:
        allowed = False
    if not allowed:
        raise HTTPException(status_code=403, detail="You do not have access to this ticket")


# --------------------------------------------------
# 1. EMPLOYEE CREATES A NEW TICKET
# --------------------------------------------------


@router.post(
    "/",
    response_model=TicketResponse,
    status_code=status.HTTP_201_CREATED
)
def create_ticket(
    ticket_data: TicketCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("employee"))
):

    # Find active SLA policy for selected priority
    sla_policy = db.query(SLAPolicy).filter(
        SLAPolicy.priority == ticket_data.priority,
        SLAPolicy.is_active == True
    ).first()

    if not sla_policy:
        raise HTTPException(
            status_code=500,
            detail="No active SLA policy found for this priority"
        )

    # Store application timestamps as UTC-naive DATETIME values
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    # Calculate automatic deadlines
    response_deadline = now + timedelta(
        minutes=sla_policy.response_minutes
    )

    resolution_deadline = now + timedelta(
        minutes=sla_policy.resolution_minutes
    )

    new_ticket = Ticket(
        title=ticket_data.title,
        description=ticket_data.description,
        category=ticket_data.category,
        priority=ticket_data.priority,
        status="open",
        created_by=current_user.id,
        

        # SLA information
        sla_policy_id=sla_policy.id,
        created_at=now,
        response_due_at=response_deadline,
        resolution_due_at=resolution_deadline
    )

    db.add(new_ticket)

    try:
        db.flush()

        initial_history = TicketHistory(
            ticket_id=new_ticket.id,
            changed_by=current_user.id,
            old_status=None,
            new_status="open"
        )

        db.add(initial_history)

        # Notify all active administrators about the new ticket
        admin_ids = [
            user.id
            for user in db.query(User).join(Role).filter(
                Role.name == "admin",
                User.is_active.is_(True)
            ).all()
        ]

        notify_users(
            db=db,
            user_ids=admin_ids,
            title="New Support Ticket",
            message=f"Ticket #{new_ticket.id}: {new_ticket.title} has been created.",
            notification_type="ticket_created",
            ticket_id=new_ticket.id,
            dedupe_key=f"ticket:{new_ticket.id}:created"
        )

        db.commit()
        db.refresh(new_ticket)

        return new_ticket

    except Exception:
        db.rollback()
        raise


# --------------------------------------------------
# 2. EMPLOYEE VIEWS THEIR OWN TICKETS
# --------------------------------------------------

@router.get(
    "/my-tickets",
    response_model=list[TicketResponse]
)
def get_my_tickets(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("employee"))
):

    tickets = db.query(Ticket).filter(
        Ticket.created_by == current_user.id
    ).order_by(
        Ticket.created_at.desc()
    ).all()

    return tickets


# --------------------------------------------------
# 2.1 TECHNICIAN VIEWS ASSIGNED TICKETS
# --------------------------------------------------

@router.get(
    "/assigned-to-me",
    response_model=list[TicketResponse]
)
def get_assigned_tickets(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("technician"))
):

    tickets = db.query(Ticket).filter(
        or_(Ticket.assigned_to == current_user.id, Ticket.created_by == current_user.id)
    ).order_by(
        Ticket.created_at.desc()
    ).all()

    return tickets


# --------------------------------------------------
# 2.2 TECHNICIAN DASHBOARD STATISTICS
# --------------------------------------------------

@router.get("/technician/dashboard")
def technician_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("technician"))
):

    tickets = db.query(Ticket).filter(
        or_(Ticket.assigned_to == current_user.id, Ticket.created_by == current_user.id)
    ).all()

    total_tickets = len(tickets)

    open_tickets = sum(
        1 for ticket in tickets
        if ticket.status == "open"
    )

    in_progress_tickets = sum(
        1 for ticket in tickets
        if ticket.status == "in_progress"
    )

    resolved_tickets = sum(
        1 for ticket in tickets
        if ticket.status == "resolved"
    )

    return {
        "technician": current_user.full_name,
        "total_tickets": total_tickets,
        "open_tickets": open_tickets,
        "in_progress_tickets": in_progress_tickets,
        "resolved_tickets": resolved_tickets
    }



# --------------------------------------------------
# 3. VIEW INDIVIDUAL TICKET DETAILS
# --------------------------------------------------



# --------------------------------------------------
# AI CATEGORY PREDICTION (V3.1)
# --------------------------------------------------

from pathlib import Path
import joblib

_V31_MODEL = None


def _load_v31_category_model():
    """Load the selected V3.1 model once per API process."""
    global _V31_MODEL

    if _V31_MODEL is None:
        project_root = Path(__file__).resolve().parents[3]
        model_path = (
            project_root
            / "ml-model-v3-1"
            / "models"
            / "category_model_v3_1.joblib"
        )
        if not model_path.exists():
            raise FileNotFoundError(f"V3.1 model not found at: {model_path}")
        _V31_MODEL = joblib.load(model_path)

    return _V31_MODEL


@router.post("/ai-predict")
def predict_ticket_category(
    prediction_data: TicketAIPredictRequest,
    current_user: User = Depends(require_roles("employee"))
):
    """Suggest a category; this endpoint does not create or modify a ticket."""
    text = f"{prediction_data.title.strip()} {prediction_data.description.strip()}".strip()

    try:
        model = _load_v31_category_model()
        probabilities = model.predict_proba([text])[0]
        classes = model.classes_
        best_index = int(probabilities.argmax())
        confidence = float(probabilities[best_index])

        return {
            "category": str(classes[best_index]),
            "confidence": round(confidence, 4),
            "is_confident": confidence >= 0.50,
            "confidence_threshold": 0.50,
            "model_version": "V3.1",
            "model_type": "synthetic_experimental",
            "requires_human_confirmation": True
        }

    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=503,
            detail="AI model is not installed. Ensure ml-model-v3-1/models/category_model_v3_1.joblib exists."
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="AI category prediction failed. You can still select a category manually."
        ) from exc


@router.get(
    "/{ticket_id}",
    response_model=TicketResponse
)
def get_ticket_details(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    ensure_ticket_access(ticket, current_user)

    return ticket


# --------------------------------------------------
# 4. ADD COMMENT TO A TICKET
# --------------------------------------------------

@router.post(
    "/{ticket_id}/comments",
    response_model=CommentResponse,
    status_code=status.HTTP_201_CREATED
)
def add_comment(
    ticket_id: int,
    comment_data: CommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    ensure_ticket_access(ticket, current_user)

    # Get the current user's role
    role = current_user.role.name

    # Record the first response from a technician

    # Record the first response from a technician
    if (
        role == "technician"
        and ticket.first_response_at is None
    ):
        now = datetime.now(timezone.utc).replace(tzinfo=None)

        ticket.first_response_at = now

        # Record a response SLA breach if response was late
        if (
            ticket.response_due_at
            and now > ticket.response_due_at
        ):
            ticket.sla_response_breached_at = now

    
    new_comment = Comment(
        ticket_id=ticket.id,
        user_id=current_user.id,
        message=comment_data.message
    )

    db.add(new_comment)
    db.flush()

    recipients = {ticket.created_by, ticket.assigned_to}
    recipients.discard(current_user.id)
    notify_users(
        db=db,
        user_ids=list(recipients),
        title="New ticket comment",
        message=f"{current_user.full_name} commented on Ticket #{ticket.id}: {ticket.title}",
        notification_type="ticket_comment",
        ticket_id=ticket.id,
        dedupe_key=f"ticket:{ticket.id}:comment:{new_comment.id}",
    )

    try:
        db.commit()
        db.refresh(new_comment)
    except Exception:
        db.rollback()
        raise

    return new_comment


# --------------------------------------------------
# 5. VIEW TICKET COMMENTS
# --------------------------------------------------

@router.get(
    "/{ticket_id}/comments",
    response_model=list[CommentResponse]
)
def get_ticket_comments(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    ensure_ticket_access(ticket, current_user)

    comments = db.query(Comment).filter(
        Comment.ticket_id == ticket_id
    ).order_by(
        Comment.created_at.asc()
    ).all()

    return comments


# --------------------------------------------------
# 6. VIEW TICKET HISTORY
# --------------------------------------------------

@router.get(
    "/{ticket_id}/history",
    response_model=list[TicketHistoryResponse]
)
def get_ticket_history(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    ensure_ticket_access(ticket, current_user)

    history = db.query(TicketHistory).filter(
        TicketHistory.ticket_id == ticket_id
    ).order_by(
        TicketHistory.changed_at.asc()
    ).all()

    return history


# --------------------------------------------------
# 7. UPDATE TICKET STATUS
# --------------------------------------------------

@router.patch(
    "/{ticket_id}/status",
    response_model=TicketResponse
)
def update_ticket_status(
    ticket_id: int,
    status_data: TicketStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    role = current_user.role.name
    old_status = ticket.status
    new_status = status_data.status

    if role == "technician":
        ensure_ticket_access(ticket, current_user)
        allowed = {
            "open": {"in_progress"},
            "in_progress": {"on_hold", "resolved"},
            "on_hold": {"in_progress", "resolved"},
        }
        if new_status not in allowed.get(old_status, set()):
            raise HTTPException(status_code=400, detail="Invalid technician status transition")
    elif role == "employee":
        ensure_ticket_access(ticket, current_user)
        if old_status != "resolved" or new_status not in {"closed", "in_progress"}:
            raise HTTPException(status_code=403, detail="Employees can only confirm a resolved ticket or reopen it")
    elif role == "admin":
        if not (
            bool(getattr(current_user, "is_main_super_admin", False))
            or not bool(getattr(current_user, "is_delegated_super_admin", False))
            or has_admin_permission(current_user, "manage_tickets")
        ):
            raise HTTPException(
                status_code=403,
                detail="You do not have the required permission: manage_tickets"
            )
    else:
        raise HTTPException(status_code=403, detail="Access denied")

   
# Record the first technician response
    now = datetime.now(timezone.utc).replace(tzinfo=None)

    if (
        current_user.role.name == "technician"
        and ticket.first_response_at is None
        and new_status in ["in_progress", "resolved", "closed"]
    ):
        ticket.first_response_at = now

        if (
            ticket.response_due_at
            and now > ticket.response_due_at
        ):
            ticket.sla_response_breached_at = now


    # Record resolution SLA breach
    if (
        new_status in ["resolved", "closed"]
        and ticket.resolution_due_at
        and now > ticket.resolution_due_at
        and ticket.sla_resolution_breached_at is None
    ):
        ticket.sla_resolution_breached_at = now


    if old_status == new_status:
        raise HTTPException(
            status_code=400,
            detail="Ticket already has this status"
        )

    # Create history record
    history_entry = TicketHistory(
        ticket_id=ticket.id,
        changed_by=current_user.id,
        old_status=old_status,
        new_status=new_status
    )

    ticket.status = new_status

    db.add(history_entry)
    db.flush()

    recipients = {ticket.created_by, ticket.assigned_to}
    recipients.discard(current_user.id)
    notify_users(
        db=db,
        user_ids=list(recipients),
        title="Ticket status updated",
        message=f"Ticket #{ticket.id} ({ticket.title}) changed from {old_status.replace('_', ' ')} to {new_status.replace('_', ' ')}.",
        notification_type="ticket_status",
        ticket_id=ticket.id,
        dedupe_key=f"ticket:{ticket.id}:status:{history_entry.id}",
    )

    db.commit()
    db.refresh(ticket)

    return ticket
