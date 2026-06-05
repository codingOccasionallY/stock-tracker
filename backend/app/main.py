# main.py — Entry point for the Stock Portfolio Tracker API

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from apscheduler.schedulers.background import BackgroundScheduler
from app.database import create_tables
from app.alerts_engine import run_alerts_engine
from app.routes.holdings import router as holdings_router
from app.routes.alerts import router as alerts_router
import os

load_dotenv()

app = FastAPI(
    title="Stock Portfolio Tracker",
    description="P&L tracking and custom alerts for your stock holdings",
    version="1.0.0"
)

# Allow requests from the React frontend running on localhost:5173
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex="http://localhost:.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

scheduler = BackgroundScheduler()

@app.on_event("startup")
def startup():
    create_tables()
    scheduler.add_job(run_alerts_engine, "interval", minutes=5)
    scheduler.start()
    print("⏰ Alerts scheduler started — checking every 5 minutes")

@app.on_event("shutdown")
def shutdown():
    scheduler.shutdown()

@app.get("/")
def health_check():
    return {
        "status":  "ok",
        "message": "Stock Portfolio Tracker API is running",
        "database_configured": os.getenv("DATABASE_URL") is not None
    }

app.include_router(holdings_router)
app.include_router(alerts_router)