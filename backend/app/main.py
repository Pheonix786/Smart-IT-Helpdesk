from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers.auth import router as auth_router
from app.routers.users import router as users_router
from app.routers.admin import router as admin_router
from app.routers.tickets import router as tickets_router
from app.routers.notifications import router as notifications_router
from app.routers.knowledge_base import router as knowledge_base_router
from app.routers.ai_assistant import router as ai_assistant_router

# Import Phase 10 models so SQLAlchemy can resolve User relationships at startup.
from app.models.department import Department
from app.models.team import Team
from app.models.knowledge_article import KnowledgeArticle, KnowledgeFeedback

from app.services.sla_monitor import (
    start_sla_monitor,
    stop_sla_monitor
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start automatic SLA monitoring
    start_sla_monitor()
    print("[Smart IT Helpdesk] SLA Monitor Started")

    yield

    # Stop monitoring during application shutdown
    stop_sla_monitor()
    print("[Smart IT Helpdesk] SLA Monitor Stopped")


app = FastAPI(
    title="Smart IT Helpdesk API",
    description="AI-Based Intelligent IT Service Management System",
    version="1.0.0",
    lifespan=lifespan
)


# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register API Routers
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(admin_router)
app.include_router(tickets_router)
app.include_router(notifications_router)
app.include_router(knowledge_base_router)
app.include_router(ai_assistant_router)


# Home API
@app.get("/")
def home():
    return {
        "message": "Smart IT Helpdesk API is running",
        "status": "Healthy",
        "sla_monitor": "Active"
    }
