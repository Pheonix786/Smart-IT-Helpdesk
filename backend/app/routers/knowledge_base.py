from datetime import datetime, timezone
import re

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, func
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user, require_admin_permission, has_admin_permission
from app.models.user import User
from app.models.knowledge_article import KnowledgeArticle, KnowledgeFeedback
from app.schemas.knowledge_base import (
    KnowledgeArticleCreate,
    KnowledgeArticleUpdate,
    KnowledgeFeedbackCreate,
)

router = APIRouter(prefix="/knowledge-base", tags=["Knowledge Base"])
VALID_STATUSES = {"draft", "published", "archived"}
DEFAULT_CATEGORIES = [
    "Network", "Hardware", "Software", "Security", "Account Access",
    "Email & Collaboration", "Printers & Peripherals", "Other",
]


def _serialize_article(article: KnowledgeArticle, db: Session, user_id: int):
    feedback_rows = db.query(KnowledgeFeedback).filter(
        KnowledgeFeedback.article_id == article.id
    ).all()
    helpful_count = sum(1 for row in feedback_rows if row.helpful)
    not_helpful_count = len(feedback_rows) - helpful_count
    own_feedback = next((row for row in feedback_rows if row.user_id == user_id), None)
    return {
        "id": article.id,
        "title": article.title,
        "summary": article.summary,
        "content": article.content,
        "category": article.category,
        "tags": article.tags or [],
        "status": article.status,
        "created_by": article.created_by,
        "updated_by": article.updated_by,
        "created_at": article.created_at.isoformat() if article.created_at else None,
        "updated_at": article.updated_at.isoformat() if article.updated_at else None,
        "published_at": article.published_at.isoformat() if article.published_at else None,
        "helpful_count": helpful_count,
        "not_helpful_count": not_helpful_count,
        "my_feedback": own_feedback.helpful if own_feedback else None,
    }


def _validate_status(status_value: str):
    if status_value not in VALID_STATUSES:
        raise HTTPException(status_code=422, detail="Status must be draft, published or archived.")


@router.get("/categories")
def list_categories(current_user: User = Depends(get_current_user)):
    return DEFAULT_CATEGORIES


@router.get("")
def list_articles(
    search: str | None = Query(default=None, max_length=180),
    category: str | None = Query(default=None, max_length=80),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    can_manage = current_user.role and current_user.role.name == "admin" and has_admin_permission(current_user, "manage_knowledge_base")
    query = db.query(KnowledgeArticle)
    if not can_manage:
        query = query.filter(KnowledgeArticle.status == "published")
    if category:
        query = query.filter(KnowledgeArticle.category == category)
    if search and search.strip():
        # Match meaningful words independently instead of requiring the entire
        # ticket title + description to appear as one exact phrase.
        stop_words = {
            "the", "and", "for", "with", "from", "this", "that", "have",
            "has", "had", "are", "was", "were", "been", "being", "into",
            "onto", "when", "where", "what", "which", "while", "your",
            "you", "our", "can", "could", "would", "should", "please",
            "help", "issue", "problem", "not", "unable",
        }
        tokens = []
        for token in re.findall(r"[a-zA-Z0-9]+", search.lower()):
            if len(token) >= 2 and token not in stop_words and token not in tokens:
                tokens.append(token)
        # Very short/generic input should not return an arbitrary article list.
        if not tokens:
            return []

        candidates = query.order_by(KnowledgeArticle.updated_at.desc()).all()
        ranked = []
        phrase = " ".join(re.findall(r"[a-zA-Z0-9]+", search.lower()))
        for article in candidates:
            title = (article.title or "").lower()
            summary = (article.summary or "").lower()
            content = (article.content or "").lower()
            category_text = (article.category or "").lower()
            tags_text = " ".join(str(tag).lower() for tag in (article.tags or []))
            fields = (title, summary, content, category_text, tags_text)
            matched = [token for token in tokens if any(token in field for field in fields)]
            if not matched:
                continue

            # Give stronger weight to title/category/tag matches so the most
            # relevant guide appears first, not simply the newest article.
            score = 0
            for token in matched:
                if token in title:
                    score += 5
                if token in category_text:
                    score += 4
                if token in tags_text:
                    score += 4
                if token in summary:
                    score += 2
                if token in content:
                    score += 1
            normalized_title = " ".join(re.findall(r"[a-zA-Z0-9]+", title))
            if phrase and (phrase in normalized_title or normalized_title in phrase):
                score += 8
            ranked.append((score, article))

        ranked.sort(
            key=lambda item: (
                item[0],
                item[1].updated_at or item[1].created_at or datetime.min,
            ),
            reverse=True,
        )
        articles = [article for _, article in ranked[:limit]]
    else:
        articles = query.order_by(KnowledgeArticle.updated_at.desc()).limit(limit).all()

    return [_serialize_article(article, db, current_user.id) for article in articles]


@router.get("/{article_id}")
def get_article(
    article_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    article = db.query(KnowledgeArticle).filter(KnowledgeArticle.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Knowledge article not found.")
    can_manage = current_user.role and current_user.role.name == "admin" and has_admin_permission(current_user, "manage_knowledge_base")
    if article.status != "published" and not can_manage:
        raise HTTPException(status_code=404, detail="Knowledge article not found.")
    return _serialize_article(article, db, current_user.id)


@router.post("", status_code=201)
def create_article(
    payload: KnowledgeArticleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_knowledge_base")),
):
    _validate_status(payload.status)
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    article = KnowledgeArticle(
        title=payload.title.strip(), summary=payload.summary.strip(), content=payload.content.strip(),
        category=payload.category.strip(),
        tags=[tag.strip() for tag in payload.tags if tag.strip()][:20],
        status=payload.status, created_by=current_user.id, updated_by=current_user.id,
        published_at=now if payload.status == "published" else None,
    )
    db.add(article)
    db.commit()
    db.refresh(article)
    return _serialize_article(article, db, current_user.id)


@router.put("/{article_id}")
def update_article(
    article_id: int,
    payload: KnowledgeArticleUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_knowledge_base")),
):
    article = db.query(KnowledgeArticle).filter(KnowledgeArticle.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Knowledge article not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "status" in updates:
        _validate_status(updates["status"])
    for key, value in updates.items():
        if key == "tags":
            value = [tag.strip() for tag in (value or []) if tag.strip()][:20]
        elif isinstance(value, str):
            value = value.strip()
        setattr(article, key, value)
    if article.status == "published" and article.published_at is None:
        article.published_at = datetime.now(timezone.utc).replace(tzinfo=None)
    article.updated_by = current_user.id
    db.commit()
    db.refresh(article)
    return _serialize_article(article, db, current_user.id)


@router.patch("/{article_id}/status")
def update_article_status(
    article_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_permission("manage_knowledge_base")),
):
    status_value = payload.get("status")
    if not isinstance(status_value, str):
        raise HTTPException(status_code=422, detail="A status value is required.")
    _validate_status(status_value)
    article = db.query(KnowledgeArticle).filter(KnowledgeArticle.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Knowledge article not found.")
    article.status = status_value
    article.updated_by = current_user.id
    if status_value == "published" and article.published_at is None:
        article.published_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(article)
    return _serialize_article(article, db, current_user.id)


@router.post("/{article_id}/feedback")
def submit_feedback(
    article_id: int,
    payload: KnowledgeFeedbackCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    article = db.query(KnowledgeArticle).filter(
        KnowledgeArticle.id == article_id,
        KnowledgeArticle.status == "published",
    ).first()
    if not article:
        raise HTTPException(status_code=404, detail="Published article not found.")
    feedback = db.query(KnowledgeFeedback).filter(
        KnowledgeFeedback.article_id == article_id,
        KnowledgeFeedback.user_id == current_user.id,
    ).first()
    if feedback is None:
        feedback = KnowledgeFeedback(article_id=article_id, user_id=current_user.id, helpful=payload.helpful)
        db.add(feedback)
    feedback.helpful = payload.helpful
    feedback.comment = payload.comment.strip() if payload.comment and payload.comment.strip() else None
    db.commit()
    return {"message": "Thank you for your feedback.", "helpful": feedback.helpful}
