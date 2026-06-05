# routes/holdings.py — CRUD endpoints for stock holdings + portfolio P&L

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, validator
from app.database import get_connection
from app.data_fetcher import get_current_price, get_price_history
from app.pnl import calculate_holding_pnl, calculate_portfolio_pnl, consolidate_holdings
import os
import requests as http_requests

router = APIRouter(prefix="/holdings", tags=["Holdings"])


class HoldingCreate(BaseModel):
    ticker:    str
    quantity:  float
    buy_price: float
    buy_date:  str

    @validator('quantity')
    def quantity_must_be_positive(cls, v):
        if v <= 0:
            raise ValueError('Quantity must be greater than zero')
        return v

    @validator('buy_price')
    def buy_price_must_be_positive(cls, v):
        if v <= 0:
            raise ValueError('Buy price must be greater than zero')
        return v

    @validator('ticker')
    def ticker_must_be_valid(cls, v):
        if not v.strip():
            raise ValueError('Ticker cannot be empty')
        return v.upper().strip()


# GET /holdings/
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

    consolidated = consolidate_holdings(raw_lots)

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
@router.post("/")
def add_holding(holding: HoldingCreate):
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


# DELETE /holdings/{holding_id}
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


# GET /holdings/exchange-rates
@router.get("/exchange-rates")
def get_exchange_rates():
    try:
        api_key = os.getenv("EXCHANGE_RATE_API_KEY")
        url = f"https://v6.exchangerate-api.com/v6/{api_key}/latest/USD"
        response = http_requests.get(url, timeout=5)
        data = response.json()

        if data.get("result") != "success":
            raise HTTPException(status_code=502, detail="Exchange rate fetch failed")

        rates = data["conversion_rates"]
        return {
            "base":  "USD",
            "rates": {
                "USD": 1.0,
                "SGD": round(rates["SGD"], 4),
                "MYR": round(rates["MYR"], 4)
            }
        }
    except Exception as e:
        return {
            "base":  "USD",
            "rates": {
                "USD": 1.0,
                "SGD": 1.34,
                "MYR": 4.72
            },
            "fallback": True
        }