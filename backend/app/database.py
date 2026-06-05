# database.py — Manages the PostgreSQL connection and table creation

import psycopg2                  # The PostgreSQL driver for Python
from psycopg2.extras import RealDictCursor  # Returns rows as dicts, not tuples
from dotenv import load_dotenv
import os

load_dotenv()

# --- Connection helper ---
# This function creates and returns a fresh database connection.
# We create a new connection per request rather than one global connection
# because PostgreSQL connections are not thread-safe to share.
def get_connection():
    return psycopg2.connect(
        os.getenv("DATABASE_URL"),
        cursor_factory=RealDictCursor  # Rows come back as {"column": value}
                                       # instead of ("value",) — much easier to work with
    )

# --- Table creation ---
# This function creates both tables if they don't already exist.
# "IF NOT EXISTS" means running this twice won't throw an error or
# wipe your data — it simply skips creation if the table is already there.
def create_tables():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS holdings (
            id          SERIAL PRIMARY KEY,
            ticker      VARCHAR(10)  NOT NULL,
            quantity    NUMERIC      NOT NULL,
            buy_price   NUMERIC      NOT NULL,
            buy_date    DATE         NOT NULL,
            created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS alert_rules (
            id           SERIAL PRIMARY KEY,
            ticker       VARCHAR(10)  NOT NULL,
            condition    TEXT         NOT NULL,
            is_active    BOOLEAN      DEFAULT TRUE,
            triggered_at TIMESTAMP    DEFAULT NULL,
            created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
        )
    """)

    conn.commit()    # Like hitting save — writes the changes to the database
    cursor.close()
    conn.close()
    print("✅ Database tables created or already exist")