# routes/holdings.py — CRUD endpoints for stock holdings + portfolio P&L

from app.data_fetcher import get_current_price, get_price_history
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.database import get_connection
from app.data_fetcher import get_current_price
from app.pnl import calculate_holding_pnl, calculate_portfolio_pnl, consolidate_holdings

router = APIRouter(prefix="/holdings", tags=["Holdings"])


class HoldingCreate(BaseModel):
    ticker:    str
    quantity:  float
    buy_price: float
    buy_date:  str


# GET /holdings/
# Fetches all raw lots from DB, consolidates by ticker,
# then calculates live P&L on each consolidated position
@router.get("/")
def get_holdings():
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        SELECT id, ticker, quantity, buy_price, buy_date
        FROM holdings
        ORDER BY buy_date ASC
    """)
    rows = cursor.fetchall()
    cursor.close()
    conn.close()

    if not rows:
        return {"holdings": [], "portfolio": {}}

    # Step 1 — Convert DB rows to plain dicts
    raw_lots = [
        {
            "id":        row["id"],
            "ticker":    row["ticker"],
            "quantity":  float(row["quantity"]),
            "buy_price": float(row["buy_price"]),
            "buy_date":  str(row["buy_date"])
        }
        for row in rows
    ]

    # Step 2 — Consolidate individual lots into one position per ticker
    consolidated = consolidate_holdings(raw_lots)

    # Step 3 — For each consolidated position, fetch live price and calculate P&L
    calculated = []
    for position in consolidated:
        try:
            current_price = get_current_price(position["ticker"])
            pnl = calculate_holding_pnl(
                ticker        = position["ticker"],
                quantity      = position["quantity"],
                buy_price     = position["buy_price"],
                buy_date      = position["buy_date"],
                current_price = current_price,
                num_lots      = position["num_lots"]
            )
            # Attach lot_ids so frontend can request deletion of specific lots
            pnl["lot_ids"] = position["lot_ids"]
            calculated.append(pnl)
        except Exception as e:
            calculated.append({
                "ticker": position["ticker"],
                "error":  str(e)
            })

    portfolio_summary = calculate_portfolio_pnl(
        [h for h in calculated if "error" not in h]
    )

    return {
        "holdings":  calculated,
        "portfolio": portfolio_summary
    }


# POST /holdings/
# Adds a new purchase lot — always stored as individual rows
@router.post("/")
def add_holding(holding: HoldingCreate):
    # Validate the ticker exists in yfinance before saving
    # This prevents broken rows from invalid tickers
    try:
        price = get_current_price(holding.ticker.upper())
        if price is None:
            raise HTTPException(
                status_code=400,
                detail=f"Could not find ticker '{holding.ticker.upper()}'. Please check the symbol and try again."
            )
    except ValueError:
        raise HTTPException(
            status_code=400,
            detail=f"Could not find ticker '{holding.ticker.upper()}'. Please check the symbol and try again."
        )

    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        INSERT INTO holdings (ticker, quantity, buy_price, buy_date)
        VALUES (%s, %s, %s, %s)
        RETURNING id
    """, (
        holding.ticker.upper(),
        holding.quantity,
        holding.buy_price,
        holding.buy_date
    ))

    new_id = cursor.fetchone()["id"]
    conn.commit()
    cursor.close()
    conn.close()

    return {
        "message": "Holding added successfully",
        "id":      new_id,
        "ticker":  holding.ticker.upper()
    }

# DELETE /holdings/{id}
# Deletes a specific purchase lot by its database ID
@router.delete("/{holding_id}")
def delete_holding(holding_id: int):
    conn   = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT id FROM holdings WHERE id = %s", (holding_id,))
    if not cursor.fetchone():
        cursor.close()
        conn.close()
        raise HTTPException(status_code=404, detail="Holding not found")

    cursor.execute("DELETE FROM holdings WHERE id = %s", (holding_id,))
    conn.commit()
    cursor.close()
    conn.close()

    return {"message": f"Holding {holding_id} deleted successfully"}

# GET /holdings/{ticker}/history
# Returns daily closing prices for charting
# Query parameter: period (default "90d") — e.g. "30d", "90d", "180d"
@router.get("/{ticker}/history")
def get_holding_history(ticker: str, period: str = "90d"):
    try:
        history = get_price_history(ticker.upper(), period)
        return {
            "ticker":  ticker.upper(),
            "period":  period,
            "history": history
        }
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))