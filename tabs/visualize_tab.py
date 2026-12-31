from PyQt6.QtWidgets import (
  QWidget, QVBoxLayout, QHBoxLayout, QPushButton, QComboBox, QStackedWidget,
  QDateEdit, QLabel
)
from PyQt6.QtCore import Qt, QDate
from matplotlib.backends.backend_qtagg import FigureCanvasQTAgg as FigureCanvas
from matplotlib.figure import Figure
from matplotlib import dates as mdates
from datetime import datetime
import numpy as np


class BalanceChart(FigureCanvas):
  """Line chart showing balance over time. The emotional rollercoaster visualized."""
  
  def __init__(self, parent=None):
    self.fig = Figure(figsize=(6, 4), dpi=100)
    self.ax = self.fig.add_subplot(111)
    super().__init__(self.fig)
    self.setParent(parent)
  
  def update_chart(self, transactions, starting_balance):
    self.ax.clear()
    
    if not transactions:
      self.ax.text(
        0.5, 0.5, "No transactions yet.\nYour financial story awaits.",
        ha='center', va='center', fontsize=12, color='gray',
        transform=self.ax.transAxes
      )
      self.ax.set_axis_off()
      self.draw()
      return
    
    # Sort by date and calculate running balance
    sorted_txns = sorted(transactions, key=lambda t: t['date'])
    
    dates = []
    balances = []
    running_balance = starting_balance

    for txn in sorted_txns:
      running_balance += txn['change']
      date_str = txn['date'][:10]
      dt = datetime.strptime(date_str, '%Y-%m-%d')
      if len(dates) > 0 and dates[-1] == dt:
        balances[-1] = running_balance / 1e6
      else:
        dates.append(dt)
        balances.append(running_balance / 1e6)

    # Use markers only when data is sparse
    marker = 'o' if len(dates) <= 60 else None

    # Plot
    self.ax.step(dates, balances, where='post', marker=marker, linewidth=2, markersize=4, color='#0078d4')

    # Smart date axis — share the same locator instance so the formatter knows the scale
    locator = mdates.AutoDateLocator()
    self.ax.xaxis.set_major_locator(locator)
    self.ax.xaxis.set_major_formatter(mdates.ConciseDateFormatter(locator))
    self.ax.margins(x=0.02)

    # Styling
    self.ax.set_title("Balance Over Time", fontsize=12, fontweight='bold')
    self.ax.set_xlabel("Date")
    self.ax.set_ylabel("Balance (millions)")
    self.ax.grid(True, alpha=0.3)
    
    # Add a horizontal line at zero
    # self.ax.axhline(y=0, color='red', linestyle='--', alpha=0.5)
    
    self.fig.tight_layout()
    self.draw()


class SpendingByReasonChart(FigureCanvas):
  """Horizontal bar chart showing where your money goes. Prepare for uncomfortable truths."""
  
  def __init__(self, parent=None):
    self.fig = Figure(figsize=(6, 4), dpi=100)
    self.ax = self.fig.add_subplot(111)
    super().__init__(self.fig)
    self.setParent(parent)
  
  def update_chart(self, transactions):
    self.ax.clear()
    
    if not transactions:
      self.ax.text(
        0.5, 0.5, "No transactions yet.\nNothing to judge... for now.",
        ha='center', va='center', fontsize=12, color='gray',
        transform=self.ax.transAxes
      )
      self.ax.set_axis_off()
      self.draw()
      return
    
    # Aggregate spending by reason (only negative amounts = expenses)
    spending_by_reason = {}
    for txn in transactions:
      if txn['change'] < 0:
        reason = txn['reason']
        spending_by_reason[reason] = spending_by_reason.get(reason, 0) + abs(txn['change'])
    
    if not spending_by_reason:
      self.ax.text(
        0.5, 0.5, "No expenses recorded.\nAre you a monk?",
        ha='center', va='center', fontsize=12, color='gray',
        transform=self.ax.transAxes
      )
      self.ax.set_axis_off()
      self.draw()
      return
    
    # Sort ascending so the largest bar appears at the top (barh plots bottom-to-top)
    sorted_spending = sorted(spending_by_reason.items(), key=lambda x: x[1], reverse=False)
    labels = [item[0] for item in sorted_spending]
    amounts = [item[1] for item in sorted_spending]
    amounts_m = [a / 1e6 for a in amounts]

    # Color palette
    colors = [
      '#0078d4', '#00a2ed', '#00bcf2', '#00d7a3', '#7fba00',
      '#f7630c', '#e81123', '#b4009e', '#744da9', '#8e8cd8'
    ]

    # Plot horizontal bars
    self.ax.barh(labels, amounts_m, color=colors[:len(labels)])

    # Percentage labels at bar ends
    total = sum(amounts)
    for i, (val, amt) in enumerate(zip(amounts_m, amounts)):
      pct = amt / total * 100
      self.ax.text(val, i, f'  {pct:.1f}%', va='center', fontsize=9)

    self.ax.set_title("Spending by Reason", fontsize=12, fontweight='bold')
    self.ax.set_xlabel("Amount (millions)")
    self.ax.grid(True, axis='x', alpha=0.3)
    self.ax.grid(False, axis='y')
    
    self.fig.tight_layout()
    self.draw()


def _income_month(date_str):
  """Salary paid on day >= 25 counts as income for the following month."""
  dt = datetime.strptime(date_str[:10], '%Y-%m-%d')
  if dt.day >= 25:
    month = dt.month % 12 + 1
    year = dt.year + (1 if dt.month == 12 else 0)
    return f"{year}-{month:02d}"
  return date_str[:7]


def _bucket_by_month(transactions):
  """Return sorted list of (YYYY-MM, income, expenses) tuples.
  Income received on day >= 25 is attributed to the following month."""
  months = {}
  for txn in transactions:
    if txn['change'] > 0:
      month = _income_month(txn['date'])
    else:
      month = txn['date'][:7]
    inc, exp = months.get(month, (0, 0))
    if txn['change'] > 0:
      months[month] = (inc + txn['change'], exp)
    else:
      months[month] = (inc, exp + abs(txn['change']))
  return [(m, inc, exp) for m, (inc, exp) in sorted(months.items())]


class MonthlyIncomeExpensesChart(FigureCanvas):
  """Grouped bar chart comparing monthly income and expenses."""

  def __init__(self, parent=None):
    self.fig = Figure(figsize=(6, 4), dpi=100)
    self.ax = self.fig.add_subplot(111)
    super().__init__(self.fig)
    self.setParent(parent)

  def update_chart(self, transactions):
    self.ax.clear()

    if not transactions:
      self.ax.text(0.5, 0.5, "No transactions yet.", ha='center', va='center',
                   fontsize=12, color='gray', transform=self.ax.transAxes)
      self.ax.set_axis_off()
      self.draw()
      return

    buckets = _bucket_by_month(transactions)
    labels = [b[0] for b in buckets]
    incomes = np.array([b[1] / 1e6 for b in buckets])
    expenses = np.array([b[2] / 1e6 for b in buckets])

    x = np.arange(len(labels))
    width = 0.4

    self.ax.bar(x - width / 2, incomes, width, label='Income', color='#7fba00')
    self.ax.bar(x + width / 2, expenses, width, label='Expenses', color='#e81123')

    self.ax.set_xticks(x)
    self.ax.set_xticklabels(labels, rotation=30, ha='right')
    self.ax.set_title("Monthly Income vs Expenses", fontsize=12, fontweight='bold')
    self.ax.set_ylabel("Amount (millions)")
    self.ax.grid(True, axis='y', alpha=0.3)
    self.ax.legend()
    self.fig.tight_layout()
    self.draw()


class NetCashFlowChart(FigureCanvas):
  """Bar chart showing net cash flow (income − expenses) per month."""

  def __init__(self, parent=None):
    self.fig = Figure(figsize=(6, 4), dpi=100)
    self.ax = self.fig.add_subplot(111)
    super().__init__(self.fig)
    self.setParent(parent)

  def update_chart(self, transactions):
    self.ax.clear()

    if not transactions:
      self.ax.text(0.5, 0.5, "No transactions yet.", ha='center', va='center',
                   fontsize=12, color='gray', transform=self.ax.transAxes)
      self.ax.set_axis_off()
      self.draw()
      return

    buckets = _bucket_by_month(transactions)
    labels = [b[0] for b in buckets]
    nets = np.array([(b[1] - b[2]) / 1e6 for b in buckets])
    colors = ['#7fba00' if n >= 0 else '#e81123' for n in nets]

    x = np.arange(len(labels))
    self.ax.bar(x, nets, color=colors)
    self.ax.axhline(0, color='black', linewidth=0.8)
    self.ax.set_xticks(x)
    self.ax.set_xticklabels(labels, rotation=30, ha='right')
    self.ax.set_title("Net Cash Flow by Month", fontsize=12, fontweight='bold')
    self.ax.set_ylabel("Net (millions)")
    self.ax.grid(True, axis='y', alpha=0.3)
    self.fig.tight_layout()
    self.draw()


class SpendingTrendChart(FigureCanvas):
  """Multi-line chart showing monthly spending per category over time."""

  COLORS = [
    '#0078d4', '#e81123', '#7fba00', '#f7630c', '#b4009e',
    '#00bcf2', '#00d7a3', '#744da9', '#8e8cd8', '#00a2ed'
  ]

  def __init__(self, parent=None):
    self.fig = Figure(figsize=(6, 4), dpi=100)
    self.ax = self.fig.add_subplot(111)
    super().__init__(self.fig)
    self.setParent(parent)

  def update_chart(self, transactions):
    self.ax.clear()

    expenses = [t for t in transactions if t['change'] < 0]

    if not expenses:
      self.ax.text(0.5, 0.5, "No expenses recorded.", ha='center', va='center',
                   fontsize=12, color='gray', transform=self.ax.transAxes)
      self.ax.set_axis_off()
      self.draw()
      return

    # Build {reason: {month: total}} mapping
    data = {}
    for txn in expenses:
      month = txn['date'][:7]
      reason = txn['reason']
      data.setdefault(reason, {})
      data[reason][month] = data[reason].get(month, 0) + abs(txn['change'])

    all_months = sorted({t['date'][:7] for t in expenses})
    month_dts = [datetime.strptime(m, '%Y-%m') for m in all_months]

    # Sort reasons by total spend descending; cap at 10 lines for readability
    ranked = sorted(data.items(), key=lambda kv: sum(kv[1].values()), reverse=True)[:10]

    for i, (reason, monthly) in enumerate(ranked):
      values = [monthly.get(m, 0) / 1e6 for m in all_months]
      self.ax.plot(month_dts, values, marker='o', markersize=4, linewidth=2,
                   color=self.COLORS[i % len(self.COLORS)], label=reason)

    locator = mdates.AutoDateLocator()
    self.ax.xaxis.set_major_locator(locator)
    self.ax.xaxis.set_major_formatter(mdates.ConciseDateFormatter(locator))
    self.ax.margins(x=0.02)
    self.ax.set_title("Spending Trend by Category", fontsize=12, fontweight='bold')
    self.ax.set_ylabel("Amount (millions)")
    self.ax.grid(True, alpha=0.3)
    self.ax.legend(fontsize=8, loc='upper left')
    self.fig.tight_layout()
    self.draw()


class VisualizeTab(QWidget):
  """Tab for visualizing your financial journey. Charts don't lie."""
  
  def __init__(self, db_manager):
    super().__init__()
    self.db = db_manager
    self._date_initialized = False
    self._needs_refresh = False
    self._cache = None  # (filtered, adjusted_start)
    self._setup_ui()
  
  def _setup_ui(self):
    layout = QVBoxLayout(self)

    # Controls row
    ctrl_layout = QHBoxLayout()

    self.chart_selector = QComboBox()
    self.chart_selector.addItems([
      "Balance Over Time",
      "Spending by Reason",
      "Monthly Income vs Expenses",
      "Net Cash Flow by Month",
      "Spending Trend by Category",
    ])
    self.chart_selector.currentIndexChanged.connect(self._on_chart_changed)
    ctrl_layout.addWidget(self.chart_selector)

    ctrl_layout.addSpacing(16)
    ctrl_layout.addWidget(QLabel("From:"))
    self.date_from = QDateEdit()
    self.date_from.setCalendarPopup(True)
    self.date_from.setDisplayFormat("yyyy-MM-dd")
    ctrl_layout.addWidget(self.date_from)

    ctrl_layout.addWidget(QLabel("To:"))
    self.date_to = QDateEdit()
    self.date_to.setCalendarPopup(True)
    self.date_to.setDisplayFormat("yyyy-MM-dd")
    self.date_to.setDate(QDate.currentDate())
    ctrl_layout.addWidget(self.date_to)

    self.reset_btn = QPushButton("Reset Range")
    self.reset_btn.clicked.connect(self._reset_range)
    ctrl_layout.addWidget(self.reset_btn)

    self.refresh_btn = QPushButton("Refresh")
    self.refresh_btn.clicked.connect(self.refresh_charts)
    ctrl_layout.addWidget(self.refresh_btn)
    ctrl_layout.addStretch()
    layout.addLayout(ctrl_layout)

    # Stacked widget — one chart visible at a time
    self.stack = QStackedWidget()
    self.balance_chart = BalanceChart()
    self.spending_chart = SpendingByReasonChart()
    self.income_expenses_chart = MonthlyIncomeExpensesChart()
    self.net_cashflow_chart = NetCashFlowChart()
    self.spending_trend_chart = SpendingTrendChart()
    for chart in (self.balance_chart, self.spending_chart,
                  self.income_expenses_chart, self.net_cashflow_chart,
                  self.spending_trend_chart):
      self.stack.addWidget(chart)
    layout.addWidget(self.stack)

    self.refresh_charts()

  def showEvent(self, event):
    super().showEvent(event)
    if self._needs_refresh and self._cache is not None:
      self._needs_refresh = False
      self._render_all(*self._cache)

  def _on_chart_changed(self, index):
    self.stack.setCurrentIndex(index)

  def _reset_range(self):
    transactions = self.db.get_all_transactions()
    all_txns = [{'date': txn['date']} for txn in transactions]
    if all_txns:
      earliest = min(t['date'][:10] for t in all_txns)
      self.date_from.setDate(QDate.fromString(earliest, "yyyy-MM-dd"))
    self.date_to.setDate(QDate.currentDate())
    self.refresh_charts()

  def refresh_charts(self):
    transactions = self.db.get_all_transactions()
    starting_balance = int(self.db.get_setting('starting_balance', '0'))

    all_txns = [
      {'date': txn['date'], 'change': txn['change'], 'reason': txn['reason']}
      for txn in transactions
    ]

    # Set date_from to earliest transaction on first load
    if not self._date_initialized and all_txns:
      earliest = min(t['date'][:10] for t in all_txns)
      self.date_from.setDate(QDate.fromString(earliest, "yyyy-MM-dd"))
      self._date_initialized = True

    date_from = self.date_from.date().toString("yyyy-MM-dd")
    date_to = self.date_to.date().toString("yyyy-MM-dd")

    pre_range_sum = sum(t['change'] for t in all_txns if t['date'][:10] < date_from)
    adjusted_start = starting_balance + pre_range_sum
    filtered = [t for t in all_txns if date_from <= t['date'][:10] <= date_to]

    self._cache = (filtered, adjusted_start)

    if self.isVisible():
      self._render_all(filtered, adjusted_start)
    else:
      self._needs_refresh = True

  def _render_all(self, filtered, adjusted_start):
    self.balance_chart.update_chart(filtered, adjusted_start)
    self.spending_chart.update_chart(filtered)
    self.income_expenses_chart.update_chart(filtered)
    self.net_cashflow_chart.update_chart(filtered)
    self.spending_trend_chart.update_chart(filtered)