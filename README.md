# Stock Portfolio Tracker

A full-stack financial web application for tracking stock holdings with live P&L calculation and a programmable multi-condition alerts engine.

Built to develop Python backend skills alongside an existing React and PostgreSQL foundation.

> **Stack:** Python · FastAPI · PostgreSQL · React · yfinance

---

## Features

### Portfolio P&L Tracker
- Add stock holdings with ticker, quantity, buy price, and purchase date
- Fetches live market prices automatically via Yahoo Finance
- Calculates unrealised P&L, cost basis, and percentage return per position
- Consolidates multiple purchases of the same ticker into one position using weighted average cost basis
- Click any holding row to expand a 90-day interactive price chart with your average buy price marked as a reference line

### Custom Alerts Engine
- Create programmable alert rules using variables like `price_drop_pct`, `volume_ratio`, and `price_gain_pct`
- Supports multi-condition logic: e.g. `price_drop_pct > 7 AND volume_ratio > 2`
- Evaluates all active rules automatically every 5 minutes in the background
- Trigger the engine manually on demand via the UI
- Reset triggered alerts to watch for the next occurrence

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, Recharts, Axios |
| Backend | Python 3.11, FastAPI, Uvicorn |
| Database | PostgreSQL |
| Data source | yfinance (Yahoo Finance) |
| Scheduler | APScheduler |
| Styling | Custom CSS (Wise design system inspired) |

---

## Project Structure

```
stock-tracker/
├── backend/
│   ├── app/
│   │   ├── main.py            # Server entry point, CORS, scheduler
│   │   ├── database.py        # PostgreSQL connection and table creation
│   │   ├── data_fetcher.py    # yfinance — price, volume, history
│   │   ├── pnl.py             # P&L engine and cost basis consolidation
│   │   ├── alerts_engine.py   # Condition evaluator and scheduler job
│   │   └── routes/
│   │       ├── holdings.py    # Holdings CRUD + price history endpoint
│   │       └── alerts.py      # Alerts CRUD + engine trigger endpoint
│   ├── .env                   # Local environment variables (not committed)
│   └── requirements.txt       # Python dependencies
└── frontend/
    └── src/
        ├── api.js             # Axios API calls
        ├── App.jsx            # Root component and tab navigation
        ├── App.css            # Global styles
        └── components/
            ├── Portfolio.jsx  # Holdings table, chart expand, P&L display
            ├── PriceChart.jsx # Recharts 90-day line chart
            └── Alerts.jsx     # Alert rules table and engine controls
```

---

## Prerequisites

- Python 3.9 or higher
- Node.js 18 or higher
- PostgreSQL 13 or higher
- Git

---

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/codingOccasionallY/stock-tracker.git
cd stock-tracker
```

---

### 2. Backend

**Create and activate a virtual environment**

```bash
cd backend
python -m venv venv
```

Windows:
```bash
venv\Scripts\activate
```

Mac/Linux:
```bash
source venv/bin/activate
```

**Install dependencies**

```bash
pip install -r requirements.txt
```

**Create the PostgreSQL database**

Open pgAdmin and create a new database called `stock_tracker`, or run:

```sql
CREATE DATABASE stock_tracker;
```

**Create the `.env` file**

Create `backend/.env` with the following:

```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/stock_tracker
```

Replace `YOUR_PASSWORD` with your PostgreSQL password. This file is excluded from version control.

**Start the server**

```bash
uvicorn app.main:app --reload
```

- API: `http://localhost:8000`
- Interactive docs: `http://localhost:8000/docs`

The database tables are created automatically on first startup.

---

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App runs at `http://localhost:5173`.

---

## API Reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Health check |
| GET | `/holdings/` | All holdings with live P&L |
| POST | `/holdings/` | Add a new holding |
| DELETE | `/holdings/{id}` | Remove a holding by lot ID |
| GET | `/holdings/{ticker}/history` | 90-day closing price history |
| GET | `/alerts/` | All alert rules |
| POST | `/alerts/` | Create an alert rule |
| DELETE | `/alerts/{id}` | Remove an alert rule |
| POST | `/alerts/{id}/reset` | Clear triggered status |
| POST | `/alerts/run` | Manually run the alerts engine |

---

## Alert Condition Variables

| Variable | Description |
|---|---|
| `current_price` | Latest market price |
| `price_drop_pct` | % drop from average buy price (requires a holding for that ticker) |
| `price_gain_pct` | % gain from average buy price (requires a holding for that ticker) |
| `volume_ratio` | Today's volume divided by 30-day average volume |
| `today_volume` | Today's raw trading volume |

**Example conditions**

```
price_drop_pct > 7 AND volume_ratio > 2
price_gain_pct > 15
current_price > 350 AND volume_ratio > 1.5
```

---

## Known Limitations

- Prices are fetched on demand — not streamed in real time
- `price_drop_pct` and `price_gain_pct` require an existing holding for that ticker to calculate against
- Alert conditions are evaluated using Python's `eval()` — appropriate for personal use, not for a multi-user production environment
- A new database connection is opened per request — a connection pool would be needed at scale

---

## Author

**Rong Zheng**  
Business Information Systems Graduate — Singapore  
[github.com/codingOccasionallY](https://github.com/codingOccasionallY)
