# data_fetcher.py — Fetches real market data from Yahoo Finance via yfinance

import yfinance as yf
import pandas as pd
import math

def sanitise(value):
    """
    Converts NaN or Infinity to None so FastAPI can serialise it as JSON.
    NaN is a valid Python/pandas float but invalid in JSON — this is the fix.
    """
    if value is None:
        return None
    if isinstance(value, float) and (math.isnan(value) or math.isinf(value)):
        return None
    return value


def get_current_price(ticker: str) -> float:
    """
    Returns the current market price for a given ticker.
    Falls back to the most recent closing price if live price is unavailable
    (e.g. outside market hours or on weekends).
    """
    stock = yf.Ticker(ticker)

    # Try fast_info first (live price during market hours)
    try:
        price = stock.fast_info["last_price"]
        if price is not None and not (isinstance(price, float) and math.isnan(price)):
            return round(float(price), 2)
    except Exception:
        pass

    # Fallback: use the most recent closing price from history
    # This works on weekends and outside market hours
    history = stock.history(period="5d")
    if history.empty:
        raise ValueError(f"Could not fetch price for ticker: {ticker}")

    price = history["Close"].iloc[-1]
    return round(float(price), 2)


def get_price_and_volume(ticker: str) -> dict:
    """
    Returns current price, today's volume, and 30-day average volume.
    Handles NaN values that occur outside market hours or on weekends.
    """
    stock = yf.Ticker(ticker)

    # Download 31 days of daily history
    history = stock.history(period="31d")

    if history.empty:
        raise ValueError(f"No data returned for ticker: {ticker}")

    # Most recent trading day with a valid closing price
    # Drops any rows where Close is NaN (can happen on the current incomplete day)
    valid_history = history.dropna(subset=["Close"])
    if valid_history.empty:
        raise ValueError(f"No valid price data for ticker: {ticker}")
    latest = valid_history.iloc[-1]

    current_price = sanitise(round(float(latest["Close"]), 2))
    today_volume  = sanitise(int(latest["Volume"])) if not math.isnan(float(latest["Volume"])) else None

    # 30-day average volume — exclude the most recent day
    prior_volume = history["Volume"].iloc[:-1]
    avg_volume_30d = sanitise(int(prior_volume.mean())) if not prior_volume.empty else None

    # Volume ratio — how many times today's volume vs the 30-day average
    if today_volume and avg_volume_30d and avg_volume_30d > 0:
        volume_ratio = round(today_volume / avg_volume_30d, 2)
    else:
        volume_ratio = None

    return {
        "ticker": ticker.upper(),
        "current_price": current_price,
        "today_volume": today_volume,
        "avg_volume_30d": avg_volume_30d,
        "volume_ratio": volume_ratio
    }
def get_price_history(ticker: str, period: str = "90d") -> list:
    """
    Returns daily closing prices for the given ticker over the specified period.

    Each item in the returned list is:
        { "date": "2024-01-15", "price": 185.23 }

    The frontend uses this to draw a line chart.
    Period examples: "30d", "90d", "180d", "1y"
    """
    stock = yf.Ticker(ticker)
    history = stock.history(period=period)

    if history.empty:
        raise ValueError(f"No history data available for ticker: {ticker}")

    # Drop any rows where Close is NaN
    history = history.dropna(subset=["Close"])

    result = []
    for date, row in history.iterrows():
        result.append({
            # strftime formats the pandas Timestamp as a readable date string
            # e.g. Timestamp("2024-01-15 00:00:00") → "2024-01-15"
            "date":  date.strftime("%Y-%m-%d"),
            "price": round(float(row["Close"]), 2)
        })

    return result