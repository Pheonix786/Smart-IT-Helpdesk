
from sqlalchemy.orm import Session

from app.models.notification import Notification


def create_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notification_type: str,
    ticket_id: int = None,
    dedupe_key: str = None,
):
    """
    Create a notification for a specific user.

    Does not commit the transaction.
    The calling API or service is responsible for committing.
    """

    # Prevent duplicate notifications
    if dedupe_key:
        existing = db.query(Notification).filter(
            Notification.dedupe_key == dedupe_key
        ).first()

        if existing:
            return existing

    notification = Notification(
        user_id=user_id,
        ticket_id=ticket_id,
        type=notification_type,
        title=title,
        message=message,
        is_read=False,
        dedupe_key=dedupe_key,
    )

    db.add(notification)

    return notification


def notify_users(
    db: Session,
    user_ids: list,
    title: str,
    message: str,
    notification_type: str,
    ticket_id: int = None,
    dedupe_key: str = None,
):
    """
    Send the same notification to multiple users.
    Each user receives an independent notification.
    """

    created_notifications = []

    # Avoid duplicate recipients
    unique_user_ids = set(user_ids)

    for user_id in unique_user_ids:
        if user_id is None:
            continue

        user_dedupe_key = (
            f"{dedupe_key}:user:{user_id}"
            if dedupe_key
            else None
        )

        notification = create_notification(
            db=db,
            user_id=user_id,
            title=title,
            message=message,
            notification_type=notification_type,
            ticket_id=ticket_id,
            dedupe_key=user_dedupe_key,
        )

        created_notifications.append(notification)

    return created_notifications
