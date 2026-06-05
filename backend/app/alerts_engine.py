# alerts_engine.py — Evaluates alert rules against live market data
# Runs on a schedule and marks rules as triggered when conditions are met

from app.database import get_connection
from app.data_fetcher import get_price_and_volume
from datetime import datetime


def build_eval_context(market_data: dict, holding: dict = None) -> dict:
    """
    Builds the variable context that alert conditions are evaluated against.

    These are the variables a user can reference in their alert rule:
        current_price   — latest market price
        today_volume    — today's trading volume
        avg_volume_30d  — 30-day average volume
        volume_ratio    — today_volume / avg_volume_30d
        price_drop_pct  — % drop from buy price (0 if no holding linked)
        price_gain_pct  — % gain from buy price (0 if no holding linked)
    """
    current_price  = market_data.get("current_price") or 0
    volume_ratio   = market_data.get("volume_ratio")  or 0
    today_volume   = market_data.get("today_volume")  or 0
    avg_volume_30d = market_data.get("avg_volume_30d") or 0

    price_drop_pct = 0
    price_gain_pct = 0

    if holding and holding.get("buy_price") and current_price:
        buy_price = float(holding["buy_price"])
        change_pct = ((current_price - buy_price) / buy_price) * 100
        price_drop_pct = round(-change_pct, 2) if change_pct < 0 else 0
        price_gain_pct = round(change_pct, 2)  if change_pct > 0 else 0

    return {
        "current_price":  current_price,
        "today_volume":   today_volume,
        "avg_volume_30d": avg_volume_30d,
        "volume_ratio":   volume_ratio,
        "price_drop_pct": price_drop_pct,
        "price_gain_pct": price_gain_pct,
    }

# Security note: eval() is used here for simplicity in a personal-use app.
# In a production multi-user environment, this would be replaced with
# a safe expression evaluator such as `simpleeval`.

def evaluate_condition(condition: str, context: dict) -> bool:
    """
    Evaluates an alert condition string against a variable context.

    Converts AND/OR to Python equivalents, then uses eval().
    Returns True if the condition is met, False otherwise.
    """
    # Normalise: users write AND/OR in caps, Python needs lowercase
    normalised = condition.replace(" AND ", " and ").replace(" OR ", " or ")

    try:
        # eval() runs the string as Python code
        # We pass the context dict as the local variables
        # so the condition can reference price_drop_pct, volume_ratio, etc.
        result = eval(normalised, {"__builtins__": {}}, context)
        return bool(result)
    except Exception as e:
        print(f"  ⚠️  Could not evaluate condition '{condition}': {e}")
        return False


def run_alerts_engine():
    """
    Main function — runs all active alert rules and triggers any that are met.
    Called by the scheduler every 5 minutes, and manually via the test endpoint.
    """
    print(f"\n🔍 Alerts engine running at {datetime.now().strftime('%H:%M:%S')}")

    conn   = get_connection()
    cursor = conn.cursor()

    # Fetch all active alert rules from the database
    cursor.execute("""
        SELECT id, ticker, condition
        FROM alert_rules
        WHERE is_active = TRUE
    """)
    rules = cursor.fetchall()

    if not rules:
        print("  No active alert rules found.")
        cursor.close()
        conn.close()
        return []

    triggered = []

    for rule in rules:
        rule_id   = rule["id"]
        ticker    = rule["ticker"]
        condition = rule["condition"]

        print(f"  Checking rule #{rule_id}: {ticker} — {condition}")

        try:
            # Fetch live market data for this ticker
            market_data = get_price_and_volume(ticker)

            # Try to find a matching holding for this ticker
            # so price_drop_pct and price_gain_pct can be calculated
            cursor.execute("""
                SELECT buy_price FROM holdings
                WHERE ticker = %s
                LIMIT 1
            """, (ticker.upper(),))
            holding = cursor.fetchone()

            # Build the variable context and evaluate the condition
            context = build_eval_context(market_data, holding)
            is_triggered = evaluate_condition(condition, context)

            print(f"    Context: {context}")
            print(f"    Result:  {'✅ TRIGGERED' if is_triggered else '❌ Not triggered'}")

            if is_triggered:
                # Mark the rule as triggered in the database
                cursor.execute("""
                    UPDATE alert_rules
                    SET triggered_at = %s
                    WHERE id = %s
                """, (datetime.now(), rule_id))

                triggered.append({
                    "rule_id":   rule_id,
                    "ticker":    ticker,
                    "condition": condition,
                    "context":   context
                })

        except Exception as e:
            print(f"    ❌ Error processing rule #{rule_id}: {e}")

    conn.commit()
    cursor.close()
    conn.close()

    print(f"  Done. {len(triggered)} rule(s) triggered.\n")
    return triggered