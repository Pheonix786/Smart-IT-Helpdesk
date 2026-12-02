from fastapi import FastAPI

app = FastAPI(
    title="Smart IT Helpdesk API",
    description="AI-Based Intelligent IT Service Management System",
    version="1.0.0"
)

@app.get("/")
def home():
    return {
        "message": "Welcome to Smart IT Helpdesk API",
        "status": "Running"
    }

@app.get("/health")
def health_check():
    return {
        "status": "Healthy"
    }