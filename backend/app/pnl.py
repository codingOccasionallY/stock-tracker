# pnl.py — P&L calculation engine
# Pure business logic. No database calls, no API calls.

def calculate_holding_pnl(
    ticker: str,
    quantity: float,
    buy_price: float,
    buy_date: str,
    current_price: float,
    num_lots: int = 1
) -> dict:

    cost_basis     = round(buy_price * quantity, 2)
    current_value  = round(current_price * quantity, 2)
    unrealised_pnl = round(current_value - cost_basis, 2)
    pnl_percentage = round((unrealised_pnl / cost_basis) * 100, 2) if cost_basis > 0 else 0

    return {
        "ticker":         ticker.upper(),
        "quantity":       quantity,
        "buy_price":      buy_price,      # weighted average buy price
        "buy_date":       buy_date,       # earliest buy date across all lots
        "current_price":  current_price,
        "cost_basis":     cost_basis,
        "current_value":  current_value,
        "unrealised_pnl": unrealised_pnl,
        "pnl_percentage": pnl_percentage,
        "is_gain":        unrealised_pnl >= 0,
        "num_lots":       num_lots         # how many purchase lots were consolidated
    }


def consolidate_holdings(holdings: list) -> list:
    """
    Groups individual purchase lots by ticker and calculates
    the weighted average buy price across all lots.

    Example:
        10 AAPL at $150  →  cost = $1,500
         5 AAPL at $200  →  cost = $1,000
        ─────────────────────────────────
        15 AAPL total       cost = $2,500
        weighted avg buy price = $2,500 / 15 = $166.67

    This is the standard method used by every brokerage.
    The database still stores individual lots — consolidation
    happens here in Python, not in the database.
    """
    from collections import defaultdict

    # Group all lots by ticker
    grouped = defaultdict(list)
    for h in holdings:
        grouped[h["ticker"].upper()].append(h)

    consolidated = []

    for ticker, lots in grouped.items():
        # Total quantity across all lots
        total_quantity = sum(float(lot["quantity"]) for lot in lots)

        # Weighted average buy price:
        # Each lot's contribution = (its quantity / total quantity) × its price
        total_cost = sum(float(lot["buy_price"]) * float(lot["quantity"]) for lot in lots)
        avg_buy_price = round(total_cost / total_quantity, 4) if total_quantity > 0 else 0

        # Use the earliest buy date to represent when position was opened
        earliest_date = min(str(lot["buy_date"]) for lot in lots)

        consolidated.append({
            "ticker":     ticker,
            "quantity":   round(total_quantity, 4),
            "buy_price":  avg_buy_price,
            "buy_date":   earliest_date,
            "num_lots":   len(lots),
            # Keep individual lot IDs so the frontend can still
            # reference them for deletion if needed
            "lot_ids":    [lot["id"] for lot in lots]
        })

    return consolidated


def calculate_portfolio_pnl(holdings: list) -> dict:

    if not holdings:
        return {
            "total_cost_basis":     0,
            "total_current_value":  0,
            "total_unrealised_pnl": 0,
            "total_pnl_percentage": 0,
            "is_gain":              True
        }

    total_cost_basis     = round(sum(h["cost_basis"]    for h in holdings), 2)
    total_current_value  = round(sum(h["current_value"] for h in holdings), 2)
    total_unrealised_pnl = round(total_current_value - total_cost_basis, 2)
    total_pnl_percentage = round(
        (total_unrealised_pnl / total_cost_basis) * 100, 2
    ) if total_cost_basis > 0 else 0

    return {
        "total_cost_basis":     total_cost_basis,
        "total_current_value":  total_current_value,
        "total_unrealised_pnl": total_unrealised_pnl,
        "total_pnl_percentage": total_pnl_percentage,
        "is_gain":              total_unrealised_pnl >= 0
    }