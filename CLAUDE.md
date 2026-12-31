# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the Application

```bash
# Activate virtual environment first
source .venv/Scripts/activate  # bash/mingw
# or on Windows cmd:
.venv\Scripts\activate.bat

# Run the application
python index.py

# Or use the Windows launcher directly
./run_app.bat
```

No build step is required — run directly with Python. The app launches maximized.

## Web app

`web/` is a React and TypeScript port that reads and writes the same SQLite file in desktop Chrome or Edge.
See `plans/web-app-plan.md`.
GitHub Pages serves `docs/`, which is generated: never edit it or put other files there.

```bash
./run_web.bat                 # build and serve on http://localhost:5173
npm --prefix web run dev      # development server, same address
npm --prefix web test         # unit tests
npm --prefix web run build    # type-check and build
npm --prefix web run build:pages   # rebuild docs/ for GitHub Pages, then commit it
```

The web app upgrades the file to schema version 1 (`TransactionLog.kind`, `SavingAccount`), downloading a backup
first. The PyQt app does not know about savings rows.

## Dependencies

Core libraries (installed in `.venv/`):
- `PyQt6` — GUI framework
- `matplotlib` + `numpy` — data visualization
- `python-dateutil` — subscription cycle date arithmetic
- `sqlite3` — built-in, no install needed

## Architecture

### Central Hub Pattern

`MainWindow` (`index.py`) owns the `DatabaseManager` instance and all 6 tabs. Tabs communicate with each other only through callbacks registered at the `MainWindow` level:

- `_on_transaction_changed()` → refreshes view + visualization tabs
- `_on_reason_changed()` → refreshes transaction + visualization tabs
- `_on_settings_changed()` → triggers balance recalculation

Each tab receives `db` (the `DatabaseManager`) and the relevant callbacks at construction time.

### Layer Separation

| Layer | Files |
|---|---|
| Data access | `database.py` — all SQLite queries, schema creation |
| UI tabs | `tabs/*.py` — one class per tab, dialogs inline |
| Theming | `styles.py` — single QSS stylesheet string |
| Entry point | `index.py` — `MainWindow` + `main()` |

### Database Schema (SQLite — `transaction_log.db`)

- **TransactionReason** (`id`, `reason`) — spending categories
- **TransactionLog** (`id`, `reason_id`, `change`, `description`, `date`) — individual transactions; `change` is signed integer (positive=income, negative=expense)
- **Subscription** (`id`, `name`, `description`, `amount`, `next_payment_date`, `cycle_value`, `cycle_unit`, `reason_id`) — recurring payments; `cycle_unit` is `'days'` or `'months'`
- **Settings** (`key`, `value`) — currently only stores `starting_balance`

Foreign keys are enabled per-connection. `DatabaseManager` uses `sqlite3.Row` factory so rows are accessible by column name.

### Key Behaviors

- **Balance calculation:** `starting_balance` (from Settings) + sum of all `TransactionLog.change` values
- **Subscription renewal:** creates a `TransactionLog` entry then advances `next_payment_date` by the cycle using `dateutil.relativedelta`
- **Visualization:** five matplotlib charts embedded via `FigureCanvasQTAgg`, selectable via dropdown with a date range filter:
  - **Balance Over Time** — step chart of running balance
  - **Spending by Reason** — horizontal bar chart ranked by total spend
  - **Monthly Income vs Expenses** — grouped bar chart per month
  - **Net Cash Flow by Month** — single bar per month (green = surplus, red = deficit)
  - **Spending Trend by Category** — multi-line chart, one line per reason (top 10)
- **Income month attribution:** income transactions dated on day ≥ 25 are bucketed into the following month for all monthly charts (end-of-month salary convention)
- **Transaction type detection:** the Add Transaction form has a Type dropdown (Income/Expense) that auto-selects based on the average sign of past transactions for the chosen reason; 0-history reasons default to Expense
