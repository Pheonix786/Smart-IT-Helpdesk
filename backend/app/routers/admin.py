import secrets


from app.models.email_domain import EmailDomain
from app.models.department import Department
from app.models.team import Team
from app.core.security import hash_password
from app.schemas.admin import (
    RoleUpdate,
    UserStatusUpdate,
    AdminUserResponse,
    AdminUserCreate,
    EmailDomainCreate,
    EmailDomainStatusUpdate,
    EmailDomainResponse,
    UserApprovalUpdate,
    UserDepartmentTeamUpdate,
    DepartmentCreate,
    DepartmentUpdate,
    DepartmentResponse,
    TeamCreate,
    TeamUpdate,
    TeamResponse
)
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session

from app.core.dependencies import (get_db, require_roles, require_admin_permission, require_any_admin_permission, assert_admin_permission)
from app.models.user import User
from app.models.role import Role
from app.models.ticket import Ticket
from app.models.comment import Comment
from app.models.ticket_history import TicketHistory
from app.models.technician_skill import TechnicianSkill
from app.services.notification_service import notify_users
from app.services.ticket_routing_service import recommend_technicians, SKILL_CATALOG
from app.schemas.admin import (
    RoleUpdate,
    UserStatusUpdate,
    AdminUserResponse
)
from app.schemas.ticket import TicketAssign, TicketResponse
from datetime import datetime, timedelta
from collections import Counter

router = APIRouter(
    prefix="/admin",
    tags=["Admin"]
)


def _protect_main_super_admin(target_user: User):
    """The Main Super Admin identity cannot be changed through ordinary admin APIs."""
    if bool(getattr(target_user, "is_main_super_admin", False)):
        raise HTTPException(
            status_code=403,
            detail="The Main Super Admin account is protected and cannot be modified through this operation."
        )




# Technician Skill Management (Phase 6)
@router.get("/technicians/{technician_id}/skills")
def get_technician_skills(
    technician_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_technicians"))
):
    technician = db.query(User).join(Role).filter(
        User.id == technician_id,
        Role.name == "technician"
    ).first()
    if not technician:
        raise HTTPException(status_code=404, detail="Technician not found")

    skills = db.query(TechnicianSkill).filter(
        TechnicianSkill.technician_id == technician_id
    ).order_by(TechnicianSkill.skill).all()

    return {
        "technician_id": technician.id,
        "technician_name": technician.full_name,
        "skills": [item.skill for item in skills],
        "available_skills": SKILL_CATALOG,
    }


@router.put("/technicians/{technician_id}/skills")
def update_technician_skills(
    technician_id: int,
    payload: dict = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_technicians"))
):
    technician = db.query(User).join(Role).filter(
        User.id == technician_id,
        Role.name == "technician"
    ).first()
    if not technician:
        raise HTTPException(status_code=404, detail="Technician not found")

    requested = payload.get("skills")
    if not isinstance(requested, list):
        raise HTTPException(
            status_code=422,
            detail="Request body must contain a skills array."
        )

    cleaned = []
    for value in requested:
        if not isinstance(value, str):
            raise HTTPException(status_code=422, detail="Each skill must be text.")
        skill = value.strip().lower().replace(" ", "_").replace("-", "_")
        if skill not in SKILL_CATALOG:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported skill '{value}'. Choose from the skill catalog."
            )
        if skill not in cleaned:
            cleaned.append(skill)

    try:
        db.query(TechnicianSkill).filter(
            TechnicianSkill.technician_id == technician_id
        ).delete(synchronize_session=False)

        for skill in cleaned:
            db.add(TechnicianSkill(technician_id=technician_id, skill=skill))

        db.commit()
        return {
            "message": "Technician skills updated successfully.",
            "technician_id": technician.id,
            "technician_name": technician.full_name,
            "skills": cleaned,
        }
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update technician skills. Please try again."
        )


# Admin Dashboard
@router.get("/dashboard")
def admin_dashboard(
    current_user: User = Depends(require_roles("admin"))
):
    return {
        "message": "Welcome to Admin Dashboard",
        "logged_in_user": current_user.full_name,
        "role": current_user.role.name
    }


# 1. View all registered users
@router.get(
    "/users",
    response_model=list[AdminUserResponse]
)
def get_all_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_any_admin_permission("manage_users", "create_admin"))
):
    return db.query(User).order_by(User.id).all()


# ==========================================
# PHASE 10: DEPARTMENT, TEAM & APPROVAL APIs
# ==========================================

@router.get("/users/pending", response_model=list[AdminUserResponse])
def get_pending_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_approvals"))
):
    return db.query(User).filter(
        User.approval_status == "pending"
    ).order_by(User.created_at.asc()).all()


@router.patch("/users/{user_id}/approval", response_model=AdminUserResponse)
def update_user_approval(
    user_id: int,
    payload: UserApprovalUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_approvals"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    _protect_main_super_admin(user)
    if user.role.name != "employee":
        raise HTTPException(status_code=400, detail="Only employee registrations use this approval workflow")

    previous_status = user.approval_status
    user.approval_status = payload.approval_status
    user.is_active = payload.approval_status == "approved"

    if previous_status != payload.approval_status:
        if payload.approval_status == "approved":
            notification_title = "Registration approved"
            notification_message = "Your employee registration has been approved. You can now sign in to Smart IT Helpdesk."
            notification_type = "account_approved"
        else:
            notification_title = "Registration update"
            notification_message = "Your employee registration was rejected. Please correct your details and submit the registration again."
            notification_type = "account_rejected"

        notify_users(
            db=db,
            user_ids=[user.id],
            title=notification_title,
            message=notification_message,
            notification_type=notification_type,
            dedupe_key=f"user:{user.id}:approval:{payload.approval_status}:{datetime.utcnow().timestamp()}",
        )

    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}/department-team", response_model=AdminUserResponse)
def update_user_department_team(
    user_id: int,
    payload: UserDepartmentTeamUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_departments"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    _protect_main_super_admin(user)

    department = db.query(Department).filter(
        Department.id == payload.department_id,
        Department.is_active.is_(True)
    ).first()
    if not department:
        raise HTTPException(status_code=400, detail="Selected department is not active")

    team = db.query(Team).filter(
        Team.id == payload.team_id,
        Team.department_id == payload.department_id,
        Team.is_active.is_(True)
    ).first()
    if not team:
        raise HTTPException(status_code=400, detail="Selected team is not active or does not belong to the department")

    user.department_id = payload.department_id
    user.team_id = payload.team_id
    db.commit()
    db.refresh(user)
    return user


@router.get("/departments", response_model=list[DepartmentResponse])
def admin_list_departments(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_departments"))
):
    return db.query(Department).order_by(Department.name.asc()).all()


@router.post("/departments", response_model=DepartmentResponse, status_code=201)
def admin_create_department(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_departments"))
):
    name = payload.name.strip()
    if db.query(Department).filter(Department.name.ilike(name)).first():
        raise HTTPException(status_code=409, detail="Department already exists")
    department = Department(name=name, description=payload.description, is_active=True)
    db.add(department)
    try:
        db.commit()
        db.refresh(department)
        return department
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to create department")


@router.patch("/departments/{department_id}", response_model=DepartmentResponse)
def admin_update_department(
    department_id: int,
    payload: DepartmentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_departments"))
):
    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    updates = payload.model_dump(exclude_unset=True)
    if "name" in updates and updates["name"] is not None:
        name = updates["name"].strip()
        duplicate = db.query(Department).filter(
            Department.name.ilike(name), Department.id != department_id
        ).first()
        if duplicate:
            raise HTTPException(status_code=409, detail="Department name already exists")
        department.name = name
    if "description" in updates:
        department.description = updates["description"]
    if "is_active" in updates and updates["is_active"] is not None:
        department.is_active = updates["is_active"]
        if not department.is_active:
            # Soft-disable child teams; retain historical user assignments.
            db.query(Team).filter(Team.department_id == department_id).update(
                {Team.is_active: False}, synchronize_session=False
            )
    db.commit()
    db.refresh(department)
    return department


@router.get("/departments/{department_id}/teams", response_model=list[TeamResponse])
def admin_list_department_teams(
    department_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_departments"))
):
    department = db.query(Department).filter(Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    return db.query(Team).filter(
        Team.department_id == department_id
    ).order_by(Team.name.asc()).all()


@router.post("/teams", response_model=TeamResponse, status_code=201)
def admin_create_team(
    payload: TeamCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_departments"))
):
    department = db.query(Department).filter(
        Department.id == payload.department_id,
        Department.is_active.is_(True)
    ).first()
    if not department:
        raise HTTPException(status_code=400, detail="Selected department is not active")
    name = payload.name.strip()
    if db.query(Team).filter(
        Team.department_id == payload.department_id,
        Team.name.ilike(name)
    ).first():
        raise HTTPException(status_code=409, detail="Team already exists in this department")
    team = Team(
        department_id=payload.department_id,
        name=name,
        description=payload.description,
        is_active=True
    )
    db.add(team)
    try:
        db.commit()
        db.refresh(team)
        return team
    except Exception:
        db.rollback()
        raise HTTPException(status_code=500, detail="Unable to create team")


@router.patch("/teams/{team_id}", response_model=TeamResponse)
def admin_update_team(
    team_id: int,
    payload: TeamUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_departments"))
):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    updates = payload.model_dump(exclude_unset=True)
    if "name" in updates and updates["name"] is not None:
        name = updates["name"].strip()
        duplicate = db.query(Team).filter(
            Team.department_id == team.department_id,
            Team.name.ilike(name),
            Team.id != team_id
        ).first()
        if duplicate:
            raise HTTPException(status_code=409, detail="Team name already exists in this department")
        team.name = name
    if "description" in updates:
        team.description = updates["description"]
    if "is_active" in updates and updates["is_active"] is not None:
        team.is_active = updates["is_active"]
    db.commit()
    db.refresh(team)
    return team


# Create a user directly from the Admin Panel
@router.post(
    "/users",
    response_model=AdminUserResponse,
    status_code=201
)
def create_user_by_admin(
    user_data: AdminUserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    email = str(user_data.email).strip().lower()

    # Prevent duplicate accounts
    existing_user = db.query(User).filter(
        User.email == email
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="A user with this email already exists."
        )

    # Validate requested role
    role_name = user_data.role_name.strip().lower()
    assert_admin_permission(current_user, "create_admin" if role_name == "admin" else "manage_users")

    role = db.query(Role).filter(
        Role.name == role_name
    ).first()

    if not role:
        raise HTTPException(
            status_code=400,
            detail="Invalid role. Choose employee, technician or admin."
        )

    if role_name not in ["employee", "technician", "admin"]:
        raise HTTPException(
            status_code=400,
            detail="This role cannot be assigned."
        )

    # Check whether the email domain is allowed
    email_domain = email.rsplit("@", 1)[-1]

    allowed_domain = db.query(EmailDomain).filter(
        EmailDomain.domain == email_domain,
        EmailDomain.is_active.is_(True)
    ).first()

    if not allowed_domain:
        raise HTTPException(
            status_code=403,
            detail="This email domain is not enabled by the administrator."
        )

    new_user = User(
        full_name=user_data.full_name.strip(),
        email=email,
        hashed_password=hash_password(user_data.password),
        role_id=role.id,
        is_active=True,
        approval_status="approved"
    )

    try:
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return new_user

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create user. Please try again."
        )


@router.post("/users/{user_id}/temporary-password")
def issue_temporary_password(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    if not bool(getattr(current_user, "is_main_super_admin", False)):
        raise HTTPException(status_code=403, detail="Only the Main Super Admin can issue temporary passwords.")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")
    _protect_main_super_admin(target)

    temporary_password = secrets.token_urlsafe(12)
    target.hashed_password = hash_password(temporary_password)
    target.force_password_change = True
    target.password_reset_at = datetime.utcnow()
    db.commit()

    # The plaintext is returned once to the Main Super Admin and is never stored.
    return {
        "message": "Temporary password issued. The user must change it at next login.",
        "temporary_password": temporary_password,
        "force_password_change": True,
    }


# 2. Change user role
@router.patch(
    "/users/{user_id}/role",
    response_model=AdminUserResponse
)
def update_user_role(
    user_id: int,
    role_data: RoleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    _protect_main_super_admin(user)

    new_role_name = role_data.role_name.strip().lower()
    if new_role_name not in ["employee", "technician", "admin"]:
        raise HTTPException(
            status_code=400,
            detail="Only employee, technician and ordinary admin roles can be assigned. Super Admin privileges are managed separately by the Main Super Admin."
        )
    assert_admin_permission(current_user, "create_admin" if new_role_name == "admin" else "manage_users")

    new_role = db.query(Role).filter(
        Role.name == new_role_name
    ).first()

    if not new_role:
        raise HTTPException(status_code=404, detail="Role not found")

    if user.id == current_user.id and new_role_name != "admin":
        raise HTTPException(
            status_code=400,
            detail="You cannot change your own admin role"
        )

    if user.role.name == "admin" and new_role_name != "admin":
        active_admins = db.query(User).join(Role).filter(
            Role.name == "admin",
            User.is_active == True
        ).count()

        if active_admins <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot remove the last active admin"
            )

    user.role_id = new_role.id

    db.commit()
    db.refresh(user)

    return user


# 3. Activate or deactivate user account
@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserResponse
)
def update_user_status(
    user_id: int,
    status_data: UserStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_users"))
):
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    _protect_main_super_admin(user)

    if user.id == current_user.id and not status_data.is_active:
        raise HTTPException(
            status_code=400,
            detail="You cannot deactivate your own account"
        )

    if user.role.name == "admin" and not status_data.is_active:
        active_admins = db.query(User).join(Role).filter(
            Role.name == "admin",
            User.is_active == True
        ).count()

        if active_admins <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot deactivate the last active admin"
            )

    user.is_active = status_data.is_active

    db.commit()
    db.refresh(user)

    return user


# 4. View all tickets
@router.get(
    "/tickets",
    response_model=list[TicketResponse]
)
def get_all_tickets(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_any_admin_permission("manage_tickets", "assign_tickets"))
):
    return db.query(Ticket).order_by(
        Ticket.created_at.desc()
    ).all()


# 5. View all active technicians
@router.get(
    "/technicians",
    response_model=list[AdminUserResponse]
)
def get_all_technicians(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_technicians"))
):
    technicians = db.query(User).join(Role).filter(
        Role.name == "technician",
        User.is_active == True
    ).order_by(User.id).all()

    return technicians



# 6.1 Smart technician recommendations for a ticket
@router.get("/tickets/{ticket_id}/recommendations")
def get_ticket_assignment_recommendations(
    ticket_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("assign_tickets"))
):
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found")

    recommendations = recommend_technicians(db, ticket)
    return {
        "ticket_id": ticket.id,
        "category": ticket.category or "other",
        "strategy": "category_experience_and_active_workload",
        "recommendations": recommendations
    }


# 6. Assign a ticket to a technician
@router.patch(
    "/tickets/{ticket_id}/assign",
    response_model=TicketResponse
)
def assign_ticket(
    ticket_id: int,
    assignment: TicketAssign,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("assign_tickets"))
):
    # Check whether the ticket exists
    ticket = db.query(Ticket).filter(
        Ticket.id == ticket_id
    ).first()

    if not ticket:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found"
        )

    # Find the selected technician
    technician = db.query(User).join(Role).filter(
        User.id == assignment.technician_id,
        Role.name == "technician"
    ).first()

    if not technician:
        raise HTTPException(
            status_code=404,
            detail="Technician not found"
        )

    # Check technician account status
    if not technician.is_active:
        raise HTTPException(
            status_code=400,
            detail="Cannot assign ticket to an inactive technician"
        )

    # Assign ticket
    previous_technician_id = ticket.assigned_to
    ticket.assigned_to = technician.id

    recipients = {ticket.created_by, technician.id}
    if previous_technician_id and previous_technician_id != technician.id:
        recipients.add(previous_technician_id)
    notify_users(
        db=db,
        user_ids=list(recipients),
        title="Ticket assigned",
        message=f"Ticket #{ticket.id} ({ticket.title}) has been assigned to {technician.full_name}.",
        notification_type="ticket_assigned",
        ticket_id=ticket.id,
        dedupe_key=f"ticket:{ticket.id}:assigned:{technician.id}:{datetime.utcnow().timestamp()}",
    )

    db.commit()
    db.refresh(ticket)

    return ticket

# 7. Delete user

@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_users"))
):
    # 1. Check whether user exists
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found."
        )

    _protect_main_super_admin(user)

    # 2. Admin cannot delete their own account
    if user.id == current_user.id:
        raise HTTPException(
            status_code=400,
            detail="You cannot delete your own admin account."
        )

    # 3. Protect the last active admin
    if user.role.name == "admin" and user.is_active:
        active_admin_count = (
            db.query(User)
            .join(User.role)
            .filter(
                User.is_active == True,
                User.role.has(name="admin")
            )
            .count()
        )

        if active_admin_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot delete the last active administrator."
            )

    # 4. Check whether this user has created tickets
    created_tickets = (
        db.query(Ticket)
        .filter(Ticket.created_by == user_id)
        .count()
    )

    # 5. Check whether tickets are assigned to this user
    assigned_tickets = (
        db.query(Ticket)
        .filter(Ticket.assigned_to == user_id)
        .count()
    )

    # 6. Check comments
    comments = (
        db.query(Comment)
        .filter(Comment.user_id == user_id)
        .count()
    )

    # 7. Check ticket history
    history_records = (
        db.query(TicketHistory)
        .filter(TicketHistory.changed_by == user_id)
        .count()
    )

    # 8. Block deletion if related records exist
    if (
        created_tickets > 0
        or assigned_tickets > 0
        or comments > 0
        or history_records > 0
    ):
        raise HTTPException(
            status_code=409,
            detail=(
                "This user has linked records and cannot be deleted. "
                "Deactivate the account instead."
            )
        )

    # 9. Delete user safely
    try:
        deleted_user_name = user.full_name

        db.delete(user)
        db.commit()

        return {
            "message": "User deleted successfully.",
            "deleted_user_id": user_id,
            "deleted_user_name": deleted_user_name
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to delete user. Please try again."
        )


# 8. Admin Analytics Dashboard


@router.get("/analytics")
def get_admin_analytics(
    period_days: int = 30,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("view_analytics"))
):
    if period_days < 1 or period_days > 365:
        raise HTTPException(
            status_code=400,
            detail="Period must be between 1 and 365 days."
        )

    today = datetime.now().date()
    start_date = today - timedelta(days=period_days - 1)
    start_datetime = datetime.combine(
        start_date,
        datetime.min.time()
    )

    all_tickets = db.query(Ticket).all()
    total_tickets = len(all_tickets)

    status_counts = Counter(
        (ticket.status or "unknown").lower()
        for ticket in all_tickets
    )

    open_tickets = status_counts.get("open", 0)
    in_progress_tickets = status_counts.get("in_progress", 0)
    resolved_tickets = status_counts.get("resolved", 0)

    period_tickets = db.query(Ticket).filter(
        Ticket.created_at >= start_datetime
    ).all()

    # Daily ticket creation trend
    daily_counts = Counter()

    for ticket in period_tickets:
        if ticket.created_at:
            daily_counts[ticket.created_at.date().isoformat()] += 1

    ticket_trend = []

    for day in range(period_days):
        current_date = start_date + timedelta(days=day)
        date_label = current_date.isoformat()

        ticket_trend.append({
            "date": date_label,
            "tickets": daily_counts.get(date_label, 0)
        })

    # Category distribution
    category_counts = Counter(
        ticket.category or "Uncategorized"
        for ticket in all_tickets
    )

    category_distribution = [
        {"category": category, "count": count}
        for category, count in category_counts.items()
    ]

    # Priority distribution
    priority_counts = Counter(
        (ticket.priority or "Unknown").lower()
        for ticket in all_tickets
    )

    priority_distribution = [
        {"priority": priority, "count": count}
        for priority, count in priority_counts.items()
    ]

    # Technician performance
    technicians = db.query(User).join(Role).filter(
        Role.name == "technician"
    ).order_by(User.id).all()

    technician_performance = []

    for technician in technicians:
        assigned = [
            ticket for ticket in all_tickets
            if ticket.assigned_to == technician.id
        ]

        resolved = [
            ticket for ticket in assigned
            if (ticket.status or "").lower() == "resolved"
        ]

        assigned_count = len(assigned)
        resolved_count = len(resolved)

        technician_performance.append({
            "technician_id": technician.id,
            "technician_name": technician.full_name,
            "email": technician.email,
            "is_active": technician.is_active,
            "assigned_tickets": assigned_count,
            "resolved_tickets": resolved_count,
            "resolution_rate": (
                round(resolved_count / assigned_count * 100, 2)
                if assigned_count else 0
            )
        })

    unassigned_tickets = sum(
        1 for ticket in all_tickets
        if ticket.assigned_to is None
    )

    # Average resolution time
    resolved_history = db.query(TicketHistory).filter(
        TicketHistory.new_status.in_(["resolved", "closed"])
    ).order_by(TicketHistory.changed_at.asc()).all()

    first_resolution = {}

    for history in resolved_history:
        if history.ticket_id not in first_resolution:
            first_resolution[history.ticket_id] = history.changed_at

    resolution_hours = []

    for ticket in all_tickets:
        resolved_at = first_resolution.get(ticket.id)

        if ticket.created_at and resolved_at:
            hours = (
                resolved_at - ticket.created_at
            ).total_seconds() / 3600

            if hours >= 0:
                resolution_hours.append(hours)

    average_resolution_hours = (
        round(sum(resolution_hours) / len(resolution_hours), 2)
        if resolution_hours else None
    )

    # ==========================================
    # SLA ANALYTICS
    # ==========================================

    now = datetime.utcnow()

    # Load resolution history for period tickets
    period_ticket_ids = [ticket.id for ticket in period_tickets]

    sla_history = []

    if period_ticket_ids:
        sla_history = db.query(TicketHistory).filter(
            TicketHistory.ticket_id.in_(period_ticket_ids),
            TicketHistory.new_status.in_(["resolved", "closed"])
        ).order_by(TicketHistory.changed_at.asc()).all()

    first_sla_resolution = {}

    for history in sla_history:
        if history.ticket_id not in first_sla_resolution:
            first_sla_resolution[history.ticket_id] = history.changed_at

    response_assessed = 0
    response_compliant = 0
    response_breached = 0

    resolution_assessed = 0
    resolution_compliant = 0
    resolution_breached = 0

    priority_sla = {}

    for ticket in period_tickets:
        priority = (ticket.priority or "unknown").lower()

        if priority not in priority_sla:
            priority_sla[priority] = {
                "priority": priority,
                "response_assessed": 0,
                "response_compliant": 0,
                "response_breached": 0,
                "resolution_assessed": 0,
                "resolution_compliant": 0,
                "resolution_breached": 0
            }

        item = priority_sla[priority]

        # Response SLA assessment
        response_is_breached = (
            ticket.sla_response_breached_at is not None
            or (
                ticket.first_response_at is not None
                and ticket.response_due_at is not None
                and ticket.first_response_at > ticket.response_due_at
            )
            or (
                ticket.first_response_at is None
                and ticket.response_due_at is not None
                and ticket.response_due_at < now
            )
        )

        response_is_assessed = (
            ticket.first_response_at is not None
            or response_is_breached
        )

        if response_is_assessed:
            response_assessed += 1
            item["response_assessed"] += 1

            if response_is_breached:
                response_breached += 1
                item["response_breached"] += 1
            else:
                response_compliant += 1
                item["response_compliant"] += 1

        # Resolution SLA assessment
        resolved_at = first_sla_resolution.get(ticket.id)

        is_resolved = (
            (ticket.status or "").lower() in ["resolved", "closed"]
            or resolved_at is not None
        )

        resolution_is_breached = (
            ticket.sla_resolution_breached_at is not None
            or (
                resolved_at is not None
                and ticket.resolution_due_at is not None
                and resolved_at > ticket.resolution_due_at
            )
            or (
                not is_resolved
                and ticket.resolution_due_at is not None
                and ticket.resolution_due_at < now
            )
        )

        resolution_is_assessed = (
            is_resolved or resolution_is_breached
        )

        if resolution_is_assessed:
            resolution_assessed += 1
            item["resolution_assessed"] += 1

            if resolution_is_breached:
                resolution_breached += 1
                item["resolution_breached"] += 1
            else:
                resolution_compliant += 1
                item["resolution_compliant"] += 1

    response_rate = (
        round(response_compliant / response_assessed * 100, 2)
        if response_assessed else 0
    )

    resolution_rate = (
        round(resolution_compliant / resolution_assessed * 100, 2)
        if resolution_assessed else 0
    )

    overall_assessed = response_assessed + resolution_assessed
    overall_compliant = response_compliant + resolution_compliant

    overall_rate = (
        round(overall_compliant / overall_assessed * 100, 2)
        if overall_assessed else 0
    )

    sla_priority_breakdown = []

    for item in priority_sla.values():
        item["response_compliance_rate"] = (
            round(
                item["response_compliant"] /
                item["response_assessed"] * 100, 2
            )
            if item["response_assessed"] else 0
        )

        item["resolution_compliance_rate"] = (
            round(
                item["resolution_compliant"] /
                item["resolution_assessed"] * 100, 2
            )
            if item["resolution_assessed"] else 0
        )

        sla_priority_breakdown.append(item)

    sla_analytics = {
        "summary": {
            "response_assessed": response_assessed,
            "response_compliant": response_compliant,
            "response_breached": response_breached,
            "response_compliance_rate": response_rate,

            "resolution_assessed": resolution_assessed,
            "resolution_compliant": resolution_compliant,
            "resolution_breached": resolution_breached,
            "resolution_compliance_rate": resolution_rate,

            "overall_assessed": overall_assessed,
            "overall_compliant": overall_compliant,
            "overall_compliance_rate": overall_rate
        },

        "priority_breakdown": sla_priority_breakdown
    }

    return {
        "period_days": period_days,

        "summary": {
            "total_tickets": total_tickets,
            "open_tickets": open_tickets,
            "in_progress_tickets": in_progress_tickets,
            "resolved_tickets": resolved_tickets,
            "unassigned_tickets": unassigned_tickets,
            "total_technicians": len(technicians),
            "average_resolution_hours": average_resolution_hours
        },

        "status_distribution": [
            {"status": status, "count": count}
            for status, count in status_counts.items()
        ],

        "ticket_trend": ticket_trend,
        "category_distribution": category_distribution,
        "priority_distribution": priority_distribution,
        "technician_performance": technician_performance,
        "sla": sla_analytics
    }



# ==========================================
# EMAIL DOMAIN MANAGEMENT
# ==========================================

# View all allowed domains
@router.get(
    "/domains",
    response_model=list[EmailDomainResponse]
)
def get_email_domains(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_domains"))
):
    return db.query(EmailDomain).order_by(
        EmailDomain.id
    ).all()


# Add a new allowed domain
@router.post(
    "/domains",
    response_model=EmailDomainResponse,
    status_code=201
)
def add_email_domain(
    domain_data: EmailDomainCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_domains"))
):
    existing = db.query(EmailDomain).filter(
        EmailDomain.domain == domain_data.domain
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Domain already exists."
        )

    new_domain = EmailDomain(
        domain=domain_data.domain,
        is_active=True
    )

    db.add(new_domain)
    db.commit()
    db.refresh(new_domain)

    return new_domain


# Enable or disable a domain
@router.patch(
    "/domains/{domain_id}",
    response_model=EmailDomainResponse
)
def update_email_domain(
    domain_id: int,
    status_data: EmailDomainStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_domains"))
):
    domain = db.query(EmailDomain).filter(
        EmailDomain.id == domain_id
    ).first()

    if not domain:
        raise HTTPException(
            status_code=404,
            detail="Domain not found."
        )

    domain.is_active = status_data.is_active

    db.commit()
    db.refresh(domain)

    return domain


# Delete a domain
@router.delete("/domains/{domain_id}")
def delete_email_domain(
    domain_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_domains"))
):
    domain = db.query(EmailDomain).filter(
        EmailDomain.id == domain_id
    ).first()

    if not domain:
        raise HTTPException(
            status_code=404,
            detail="Domain not found."
        )

    deleted_domain = domain.domain

    db.delete(domain)
    db.commit()

    return {
        "message": "Domain deleted successfully",
        "domain": deleted_domain
    }


# ==========================================
# PHASE 11B: MAIN SUPER ADMIN CONSOLE APIs
# ==========================================

SUPER_ADMIN_PERMISSION_CATALOG = {
    "manage_users",
    "create_admin",
    "manage_approvals",
    "manage_tickets",
    "assign_tickets",
    "manage_technicians",
    "manage_departments",
    "view_analytics",
    "manage_domains",
    "manage_sla",
    "manage_admin_permissions",
    "send_alerts",
    "manage_knowledge_base",
}


# ==========================================
# ADMIN ALERTS (granular permission: send_alerts)
# ==========================================

@router.get("/alerts/recipients")
def list_alert_recipients(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("send_alerts")),
):
    """Return active users available to receive a broadcast or targeted alert."""
    recipients = (
        db.query(User)
        .join(Role)
        .filter(User.is_active.is_(True))
        .order_by(User.full_name.asc(), User.email.asc())
        .all()
    )
    return [
        {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role.name if user.role else "user",
        }
        for user in recipients
    ]


@router.post("/alerts", status_code=201)
def send_admin_alert(
    payload: dict = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("send_alerts")),
):
    """Create a separate notification row for every selected active recipient."""
    title = payload.get("title")
    message = payload.get("message")
    send_to_all = payload.get("send_to_all", False)
    recipient_ids = payload.get("recipient_ids", [])

    if not isinstance(title, str) or not title.strip() or len(title.strip()) > 150:
        raise HTTPException(status_code=422, detail="Title is required and must be 150 characters or fewer.")
    if not isinstance(message, str) or not message.strip() or len(message.strip()) > 10000:
        raise HTTPException(status_code=422, detail="Message is required and must be 10,000 characters or fewer.")
    if not isinstance(send_to_all, bool):
        raise HTTPException(status_code=422, detail="send_to_all must be true or false.")
    if not isinstance(recipient_ids, list) or any(
        isinstance(item, bool) or not isinstance(item, int) for item in recipient_ids
    ):
        raise HTTPException(status_code=422, detail="recipient_ids must be an array of user IDs.")

    if send_to_all:
        recipients = (
            db.query(User)
            .filter(User.is_active.is_(True))
            .order_by(User.id.asc())
            .all()
        )
    else:
        unique_ids = sorted(set(recipient_ids))
        if not unique_ids:
            raise HTTPException(status_code=422, detail="Select at least one recipient or choose all active users.")
        recipients = (
            db.query(User)
            .filter(User.id.in_(unique_ids), User.is_active.is_(True))
            .all()
        )
        found_ids = {user.id for user in recipients}
        missing_ids = set(unique_ids) - found_ids
        if missing_ids:
            raise HTTPException(
                status_code=400,
                detail="One or more selected recipients do not exist or are not active."
            )

    if not recipients:
        raise HTTPException(status_code=400, detail="There are no active users to receive this alert.")

    notify_users(
        db=db,
        user_ids=[user.id for user in recipients],
        title=title.strip(),
        message=message.strip(),
        notification_type="admin_alert",
    )
    db.commit()

    return {
        "message": "Alert sent successfully.",
        "recipient_count": len(recipients),
        "sent_to_all_active_users": send_to_all,
    }


@router.get("/my-access")
def get_my_admin_access(
    current_user: User = Depends(require_roles("admin")),
):
    """Return effective permissions for the signed-in Admin account."""
    is_main = bool(getattr(current_user, "is_main_super_admin", False))
    is_delegated = bool(getattr(current_user, "is_delegated_super_admin", False))
    effective_permissions = (
        sorted(SUPER_ADMIN_PERMISSION_CATALOG)
        if is_main
        else sorted(set(current_user.admin_permissions or []) & SUPER_ADMIN_PERMISSION_CATALOG)
    )
    return {
        "is_main_super_admin": is_main,
        "is_delegated_super_admin": is_delegated,
        "admin_permissions": effective_permissions,
    }


def _require_main_super_admin(current_user: User):
    if not bool(getattr(current_user, "is_main_super_admin", False)):
        raise HTTPException(
            status_code=403,
            detail="Only the Main Super Admin can access this management operation.",
        )


def _administrator_payload(user: User):
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role.name if user.role else None,
        "is_active": bool(user.is_active),
        "is_main_super_admin": bool(user.is_main_super_admin),
        "is_delegated_super_admin": bool(user.is_delegated_super_admin),
        "admin_permissions": user.admin_permissions or [],
    }


@router.get("/super-admin/administrators")
def super_admin_list_administrators(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    is_root = bool(getattr(current_user, "is_main_super_admin", False))
    is_delegated = bool(getattr(current_user, "is_delegated_super_admin", False))
    if not is_root:
        assert_admin_permission(current_user, "manage_admin_permissions")
        if not is_delegated:
            raise HTTPException(status_code=403, detail="Delegated administrator-permission access is required.")

    query = db.query(User).join(Role).filter(Role.name == "admin")
    if not is_root:
        # Delegated administrators can see and manage ordinary Admins only.
        query = query.filter(
            User.is_main_super_admin.is_(False),
            User.is_delegated_super_admin.is_(False),
            User.id != current_user.id,
        )
    administrators = query.order_by(User.id.asc()).all()
    return [_administrator_payload(user) for user in administrators]


@router.patch("/super-admin/administrators/{user_id}/delegation")
def super_admin_update_delegation(
    user_id: int,
    payload: dict = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    _require_main_super_admin(current_user)
    enabled = payload.get("is_delegated_super_admin")
    if not isinstance(enabled, bool):
        raise HTTPException(status_code=422, detail="is_delegated_super_admin must be true or false.")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Administrator not found.")
    _protect_main_super_admin(target)
    if not target.role or target.role.name != "admin":
        raise HTTPException(status_code=400, detail="Only an ordinary Admin account can be delegated.")
    if not target.is_active:
        raise HTTPException(status_code=400, detail="Activate the Admin account before delegating Super Admin access.")

    target.is_delegated_super_admin = enabled
    if target.admin_permissions is None:
        target.admin_permissions = []

    db.commit()
    db.refresh(target)
    return _administrator_payload(target)


@router.put("/super-admin/administrators/{user_id}/permissions")
def super_admin_update_permissions(
    user_id: int,
    payload: dict = Body(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin")),
):
    is_root = bool(getattr(current_user, "is_main_super_admin", False))
    is_delegated = bool(getattr(current_user, "is_delegated_super_admin", False))

    if not is_root:
        assert_admin_permission(current_user, "manage_admin_permissions")
        if not is_delegated:
            raise HTTPException(status_code=403, detail="Delegated administrator-permission access is required.")
        if user_id == current_user.id:
            raise HTTPException(status_code=403, detail="You cannot change your own permissions.")

    requested = payload.get("permissions")
    if not isinstance(requested, list) or any(not isinstance(item, str) for item in requested):
        raise HTTPException(status_code=422, detail="permissions must be an array of permission keys.")

    unknown = sorted(set(requested) - SUPER_ADMIN_PERMISSION_CATALOG)
    if unknown:
        raise HTTPException(status_code=400, detail=f"Unsupported permissions: {', '.join(unknown)}")

    if not is_root and "manage_admin_permissions" in requested:
        raise HTTPException(status_code=403, detail="Only the Main Super Admin can grant administrator-permission management.")

    target = db.query(User).filter(User.id == user_id).first()
    if not target:
        raise HTTPException(status_code=404, detail="Administrator not found.")
    _protect_main_super_admin(target)
    if not target.role or target.role.name != "admin":
        raise HTTPException(status_code=400, detail="Permissions can only be assigned to Admin accounts.")

    if not is_root and bool(getattr(target, "is_delegated_super_admin", False)):
        raise HTTPException(status_code=403, detail="Delegated Super Admin accounts can only be managed by the Main Super Admin.")

    if is_root and "manage_admin_permissions" in requested and not bool(getattr(target, "is_delegated_super_admin", False)):
        raise HTTPException(
            status_code=400,
            detail="Grant administrator-permission management only to a Delegated Super Admin account."
        )

    target.admin_permissions = sorted(set(requested))
    db.commit()
    db.refresh(target)
    return _administrator_payload(target)

