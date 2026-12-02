
from fastapi import FastAPI

from app.routers.auth import router as auth_router
from app.routers.users import router as users_router


app = FastAPI(
    title="Smart IT Helpdesk API",
    description="AI-Based Intelligent IT Service Management System",
    version="1.0.0"
)


# Register API routers
app.include_router(auth_router)
app.include_router(users_router)


@app.get("/")
def home():
    return {
        "message": "Smart IT Helpdesk API is running",
        "status": "Healthy"
    }
