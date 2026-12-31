from PyQt6.QtWidgets import (
  QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
  QComboBox, QSpinBox, QTextEdit, QGroupBox, QFormLayout,
  QMessageBox, QDateEdit, QSizePolicy
)
from PyQt6.QtCore import QDate, Qt, pyqtSignal
from PyQt6.QtGui import QPainter, QPen, QColor, QFont


class DayStripWidget(QWidget):
  """Horizontal scrollable day strip — shows 5 days with the selected day centred."""

  date_changed = pyqtSignal(QDate)

  _CELL_COUNT = 5
  _CELL_W = 52
  _CELL_H = 40

  def __init__(self, parent=None):
    super().__init__(parent)
    self._date = QDate.currentDate()
    self.setFixedSize(self._CELL_W * self._CELL_COUNT, self._CELL_H)
    self.setCursor(Qt.CursorShape.PointingHandCursor)
    self.setToolTip("Click a day or scroll to change date")

  def date(self):
    return self._date

  def setDate(self, date):
    if date != self._date:
      self._date = date
      self.update()

  # ── painting ──────────────────────────────────────────────────────────────

  def paintEvent(self, event):
    painter = QPainter(self)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, False)

    w = self._CELL_W
    h = self._CELL_H

    for i in range(self._CELL_COUNT):
      offset = i - 2          # -2 … +2
      day_date = self._date.addDays(offset)
      x = i * w
      is_center = (i == 2)

      # ── background ────────────────────────────────────────────────────────
      if is_center:
        painter.fillRect(x, 0, w, h, QColor("#cce4f7"))
      else:
        painter.fillRect(x, 0, w, h, QColor("#ffffff"))

      # ── border ────────────────────────────────────────────────────────────
      pen = QPen(QColor("#0078d4") if is_center else QColor("#c0c0c0"), 1)
      painter.setPen(pen)
      painter.drawRect(x, 0, w - 1, h - 1)

      # ── day number ────────────────────────────────────────────────────────
      font = QFont()
      font.setPointSize(13)
      font.setBold(is_center)
      painter.setFont(font)
      painter.setPen(QPen(QColor("#0078d4") if is_center else QColor("#555555")))
      painter.drawText(x, 0, w, h, Qt.AlignmentFlag.AlignCenter, str(day_date.day()))

    painter.end()

  # ── interaction ───────────────────────────────────────────────────────────

  def mousePressEvent(self, event):
    if event.button() != Qt.MouseButton.LeftButton:
      return
    cell = int(event.position().x()) // self._CELL_W
    offset = cell - 2
    if offset != 0:
      self._date = self._date.addDays(offset)
      self.update()
      self.date_changed.emit(self._date)

  def wheelEvent(self, event):
    delta = -1 if event.angleDelta().y() > 0 else 1
    self._date = self._date.addDays(delta)
    self.update()
    self.date_changed.emit(self._date)


class DateStripPicker(QWidget):
  """Composite date picker: day strip + month/year label + calendar popup."""

  date_changed = pyqtSignal(QDate)

  def __init__(self, parent=None):
    super().__init__(parent)
    layout = QHBoxLayout(self)
    layout.setContentsMargins(0, 0, 0, 0)
    layout.setSpacing(10)

    self.strip = DayStripWidget()
    self.strip.date_changed.connect(self._on_strip_changed)
    layout.addWidget(self.strip)

    self.month_year_label = QLabel()
    font = QFont()
    font.setPointSize(11)
    self.month_year_label.setFont(font)
    self.month_year_label.setMinimumWidth(70)
    layout.addWidget(self.month_year_label)

    self.date_edit = QDateEdit()
    self.date_edit.setCalendarPopup(True)
    self.date_edit.setDisplayFormat("yyyy-MM-dd")
    self.date_edit.dateChanged.connect(self._on_calendar_changed)
    layout.addWidget(self.date_edit)

    self.today_btn = QPushButton("Today")
    self.today_btn.setFixedWidth(70)
    self.today_btn.setContentsMargins(8, 0, 8, 0)
    self.today_btn.clicked.connect(lambda: self._update_all(QDate.currentDate(), source="init") or self.date_changed.emit(QDate.currentDate()))
    layout.addWidget(self.today_btn)

    layout.addStretch()

    self._update_all(QDate.currentDate(), source="init")

  # ── internal helpers ──────────────────────────────────────────────────────

  def _update_all(self, date, source):
    self.strip.setDate(date)
    self.month_year_label.setText(f"/{date.month()}/{date.year()}")
    if source != "calendar":
      self.date_edit.blockSignals(True)
      self.date_edit.setDate(date)
      self.date_edit.blockSignals(False)

  def _on_strip_changed(self, date):
    self._update_all(date, source="strip")
    self.date_changed.emit(date)

  def _on_calendar_changed(self, date):
    self._update_all(date, source="calendar")
    self.strip.setDate(date)
    self.date_changed.emit(date)

  # ── public API ────────────────────────────────────────────────────────────

  def date(self):
    return self.strip.date()

  def setDate(self, date):
    self._update_all(date, source="init")


class TransactionTab(QWidget):
  """Tab for adding transactions. Where dreams meet integers."""

  def __init__(self, db_manager, on_transaction_added=None):
    super().__init__()
    self.db = db_manager
    self.on_transaction_added = on_transaction_added
    self._setup_ui()

  def _setup_ui(self):
    layout = QVBoxLayout(self)

    input_group = QGroupBox("Add New Transaction")
    form_layout = QFormLayout(input_group)

    # Reason dropdown
    self.reason_combo = QComboBox()
    self.reason_combo.currentIndexChanged.connect(self._on_reason_changed)
    form_layout.addRow("Reason:", self.reason_combo)

    # Type dropdown
    self.type_combo = QComboBox()
    self.type_combo.addItems(["Expense", "Income"])
    form_layout.addRow("Type:", self.type_combo)

    # Custom date strip picker
    self.date_picker = DateStripPicker()
    form_layout.addRow("Date:", self.date_picker)

    # Amount (always positive — sign determined by Type)
    change_container = QWidget()
    change_container.setSizePolicy(QSizePolicy.Policy.Fixed, QSizePolicy.Policy.Fixed)
    change_layout = QHBoxLayout(change_container)
    change_layout.setContentsMargins(0, 0, 0, 0)
    self.change_input = QSpinBox()
    self.change_input.setRange(0, 999999999)
    self.change_input.setValue(0)
    change_layout.addWidget(self.change_input)
    form_layout.addRow("Amount:", change_container)

    # Description
    self.description_input = QTextEdit()
    self.description_input.setPlaceholderText("Optional description of your financial decision...")
    self.description_input.setMaximumHeight(80)
    form_layout.addRow("Description:", self.description_input)

    # Add button
    self.add_btn = QPushButton("Add Transaction")
    self.add_btn.clicked.connect(self._add_transaction)
    form_layout.addRow(self.add_btn)

    layout.addWidget(input_group)
    layout.addStretch()

    # Now safe to refresh
    self._refresh_reasons()

  def refresh_reasons(self):
    """Public method to refresh reasons from outside."""
    self._refresh_reasons()

  def _refresh_reasons(self):
    self.reason_combo.blockSignals(True)
    self.reason_combo.clear()
    reasons = self.db.get_all_reasons()
    if not reasons:
      self.reason_combo.addItem("-- No reasons yet (add some first!) --", None)
      self.add_btn.setEnabled(False)
    else:
      self.add_btn.setEnabled(True)
      for reason in reasons:
        self.reason_combo.addItem(reason['reason'], reason['id'])
    self.reason_combo.blockSignals(False)
    self._on_reason_changed()

  def _on_reason_changed(self):
    """Auto-detect Income/Expense based on average of past transactions for this reason."""
    reason_text = self.reason_combo.currentText()
    all_txns = self.db.get_all_transactions()
    matching = [t['change'] for t in all_txns if t['reason'] == reason_text]
    if matching:
      avg = sum(matching) / len(matching)
      self.type_combo.setCurrentText("Income" if avg > 0 else "Expense")
    else:
      self.type_combo.setCurrentText("Expense")

  def _add_transaction(self):
    reason_id = self.reason_combo.currentData()
    if reason_id is None:
      QMessageBox.warning(
        self, "No Reason",
        "Please add a transaction reason first. We need to categorize your spending guilt."
      )
      return

    amount = self.change_input.value()
    if self.type_combo.currentText() == "Expense":
      amount = -amount
    description = self.description_input.toPlainText().strip() or None
    date = self.date_picker.date().toString("yyyy-MM-dd")

    try:
      self.db.add_transaction(reason_id, amount, description, date)
      self.change_input.setValue(0)
      self.description_input.clear()
      # Date is intentionally NOT reset — user keeps the selected date
      if self.on_transaction_added:
        self.on_transaction_added()
    except Exception as e:
      QMessageBox.critical(self, "Database Error", f"Failed to add transaction: {e}")
