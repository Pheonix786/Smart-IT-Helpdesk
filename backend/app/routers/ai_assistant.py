import logging
import os

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, require_roles
from app.models.user import User
from app.schemas.ai_assistant import AIChatRequest, TroubleshootRequest
from app.services.ai_resolution_service import (
    build_source_payload,
    generate_conversational_reply,
    generate_troubleshooting_answer,
    retrieve_relevant_articles,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ai-assistant", tags=["AI Resolution Assistant"])


def _get_sources(db: Session, title: str, description: str):
    articles = retrieve_relevant_articles(
        db=db,
        title=title,
        description=description,
        limit=4,
    )
    return build_source_payload(articles)


@router.post("/troubleshoot")
def troubleshoot_issue(
    payload: TroubleshootRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("employee")),
):
    """Generate one-shot troubleshooting guidance grounded in published KB articles."""
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(
            status_code=503,
            detail="AI assistant is not configured yet. Add GROQ_API_KEY to the backend environment.",
        )

    sources = _get_sources(db, payload.title.strip(), payload.description.strip())
    try:
        answer = generate_troubleshooting_answer(
            title=payload.title.strip(),
            description=payload.description.strip(),
            sources=sources,
        )
    except Exception:
        logger.exception(
            "Groq troubleshooting request failed for user_id=%s.",
            getattr(current_user, "id", "unknown"),
        )
        raise HTTPException(
            status_code=502,
            detail="The AI assistant is temporarily unavailable. You can still create your support ticket.",
        )

    return {
        "answer": answer,
        "grounded": bool(sources),
        "mode": "knowledge_base_grounded" if sources else "general_guidance",
        "sources": sources,
        "message": (
            "Answer generated using matching published Knowledge Base articles."
            if sources
            else "No matching published article was found; this is general AI guidance."
        ),
    }


@router.post("/chat")
def chat_with_assistant(
    payload: AIChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("employee")),
):
    """Generate a conversational troubleshooting turn; no ticket is created here."""
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(
            status_code=503,
            detail="AI assistant is not configured yet. Add GROQ_API_KEY to the backend environment.",
        )

    messages = [message.model_dump() for message in payload.messages]
    if messages[-1]["role"] != "user":
        raise HTTPException(
            status_code=422,
            detail="The latest chat message must be from the employee.",
        )

    # Retrieve against the original issue plus the latest employee message.
    latest_user_message = messages[-1]["content"]
    retrieval_text = f"{payload.description.strip()} {latest_user_message}"
    sources = _get_sources(
        db,
        payload.title.strip(),
        retrieval_text,
    )

    try:
        answer = generate_conversational_reply(
            title=payload.title.strip(),
            description=payload.description.strip(),
            messages=messages,
            sources=sources,
        )
    except Exception:
        logger.exception(
            "Groq conversational assistant failed for user_id=%s.",
            getattr(current_user, "id", "unknown"),
        )
        raise HTTPException(
            status_code=502,
            detail="The AI assistant is temporarily unavailable. You can still create a support ticket.",
        )

    return {
        "reply": answer,
        "grounded": bool(sources),
        "mode": "knowledge_base_grounded" if sources else "general_guidance",
        "sources": sources,
    }
