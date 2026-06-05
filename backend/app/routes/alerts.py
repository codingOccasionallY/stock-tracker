# routes/alerts.py — CRUD endpoints for alert rules

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.database import get_connection
from app.alerts_engine import run_alerts_engine

router = APIRouter(prefix="/alerts", tags=["Alerts"])


# Request body schema for creating a new alert rule
class AlertCreate(BaseModel):
    ticker:    str
    condition: str   # e.g. "price_drop_pct > 7 AND volume_ratio > 2"


# GET /alerts
# Returns all alert rules
@router.get("/")
def get_alerts():
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT id, ticker, condition, is_active, triggered_at, created_at
        FROM alert_rules
        ORDER BY created_at DESC
    """)
    rows = cursor.fetchall()

    cursor.close()
    conn.close()

    # Convert datetime objects to strings so they serialise cleanly to JSON
    alerts = []
    for row in rows:
        alerts.append({
            "id":           row["id"],
            "ticker":       row["ticker"],
            "condition":    row["condition"],
            "is_active":    row["is_active"],
            "triggered_at": str(row["triggered_at"]) if row["triggered_at"] else None,
            "created_at":   str(row["created_at"])
        })

    return {"alerts": alerts}


# POST /alerts
# Creates a new alert rule
@router.post("/")
def create_alert(alert: AlertCreate):
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO alert_rules (ticker, condition, is_active)
        VALUES (%s, %s, TRUE)
        RETURNING id
    """, (alert.ticker.upper(), alert.condition))

    new_id = cursor.fetchone()["id"]
    conn.commit()
    cursor.close()
    conn.close()

    return {
        "message":   "Alert rule created successfully",
        "id":        new_id,
        "ticker":    alert.ticker.upper(),
        "condition": alert.condition
    }


# DELETE /alerts/{id}
# Removes an alert rule by ID
@router.delete("/{alert_id}")
def delete_alert(alert_id: int):
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT id FROM alert_rules WHERE id = %s", (alert_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        raise HTTPException(status_code=404, detail="Alert rule not found")

    cursor.execute("DELETE FROM alert_rules WHERE id = %s", (alert_id,))
    conn.commit()
    cursor.close()
    conn.close()

    return {"message": f"Alert rule {alert_id} deleted successfully"}

# POST /alerts/{id}/reset
# Clears triggered_at so the alert is fresh and ready to fire again
@router.post("/{alert_id}/reset")
def reset_alert(alert_id: int):
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT id FROM alert_rules WHERE id = %s", (alert_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        raise HTTPException(status_code=404, detail="Alert rule not found")

    cursor.execute("""
        UPDATE alert_rules
        SET triggered_at = NULL
        WHERE id = %s
    """, (alert_id,))

    conn.commit()
    cursor.close()
    conn.close()

    return {"message": f"Alert {alert_id} reset successfully"}



# POST /alerts/run
# Manually triggers the alerts engine — same as the test endpoint but permanent
@router.post("/run")
def run_alerts():
    try:
        triggered = run_alerts_engine()
        return {
            "message":   f"{len(triggered)} alert(s) triggered",
            "triggered": triggered
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))