from PyQt6.QtWidgets import (
  QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
  QTableWidget, QTableWidgetItem, QHeaderView, QMessageBox,
  QDialog, QDialogButtonBox, QFormLayout, QComboBox, QSpinBox,
  QTextEdit, QDateEdit
)
from PyQt6.QtCore import Qt, QDate
from PyQt6.QtGui import QColor

PAGE_SIZE = 50


class EditTransactionDialog(QDialog):
  """Dialog for editing a transaction. All the fields, none of the commitment."""

  def __init__(self, parent, db_manager, transaction):
    super().__init__(parent)
    self.db = db_manager
    self.setWindowTitle("Edit Transaction")
    self.setMinimumWidth(400)

    layout = QVBoxLayout(self)
    form_layout = QFormLayout()

    # Reason dropdown
    self.reason_combo = QComboBox()
    reasons = self.db.get_all_reasons()
    current_reason_id = transaction['reason_id']
    selected_index = 0
    for i, reason in enumerate(reasons):
      self.reason_combo.addItem(reason['reason'], reason['id'])
      if reason['id'] == current_reason_id:
        selected_index = i
    self.reason_combo.setCurrentIndex(selected_index)
    form_layout.addRow("Reason:", self.reason_combo)

    # Date picker
    self.date_input = QDateEdit()
    self.date_input.setCalendarPopup(True)
    self.date_input.setDisplayFormat("yyyy-MM-dd")
    date_str = str(transaction['date'])[:10]
    self.date_input.setDate(QDate.fromString(date_str, "yyyy-MM-dd"))
    form_layout.addRow("Date:", self.date_input)

    # Amount
    self.change_input = QSpinBox()
    self.change_input.setRange(-999999999, 999999999)
    self.change_input.setValue(transaction['change'])
    form_layout.addRow("Amount:", self.change_input)

    # Description
    self.description_input = QTextEdit()
    self.description_input.setMaximumHeight(80)
    self.description_input.setText(transaction['description'] or "")
    form_layout.addRow("Description:", self.description_input)

    layout.addLayout(form_layout)

    buttons = QDialogButtonBox(
      QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel
    )
    buttons.accepted.connect(self.accept)
    buttons.rejected.connect(self.reject)
    layout.addWidget(buttons)

  def get_values(self):
    return {
      'reason_id': self.reason_combo.currentData(),
      'date': self.date_input.date().toString("yyyy-MM-dd"),
      'change': self.change_input.value(),
      'description': self.description_input.toPlainText().strip() or None
    }


class ViewTab(QWidget):
  """Tab for viewing transactions. Witness your financial choices in all their glory."""

  def __init__(self, db_manager):
    super().__init__()
    self.db = db_manager
    self._current_page = 0
    self._total_count = 0
    self._setup_ui()

  def _setup_ui(self):
    layout = QVBoxLayout(self)

    # Button row
    btn_layout = QHBoxLayout()
    self.refresh_btn = QPushButton("Refresh")
    self.refresh_btn.clicked.connect(self.refresh_data)
    btn_layout.addWidget(self.refresh_btn)

    self.delete_btn = QPushButton("Delete Selected")
    self.delete_btn.clicked.connect(self._delete_transaction)
    btn_layout.addWidget(self.delete_btn)

    self.edit_btn = QPushButton("Edit Selected")
    self.edit_btn.clicked.connect(self._edit_transaction)
    btn_layout.addWidget(self.edit_btn)

    btn_layout.addStretch()

    self.summary_label = QLabel()
    btn_layout.addWidget(self.summary_label)
    layout.addLayout(btn_layout)

    # Transaction table
    self.table = QTableWidget()
    self.table.setColumnCount(5)
    self.table.setHorizontalHeaderLabels(["ID", "Date", "Reason", "Amount", "Description"])
    self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.ResizeToContents)
    self.table.horizontalHeader().setSectionResizeMode(4, QHeaderView.ResizeMode.Stretch)
    self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
    self.table.setAlternatingRowColors(True)
    self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
    self.table.hideColumn(0)
    layout.addWidget(self.table)

    # Pagination row
    page_layout = QHBoxLayout()
    self.prev_btn = QPushButton("< Prev")
    self.prev_btn.clicked.connect(self._prev_page)
    self.next_btn = QPushButton("Next >")
    self.next_btn.clicked.connect(self._next_page)
    self.page_label = QLabel()
    page_layout.addWidget(self.prev_btn)
    page_layout.addWidget(self.page_label)
    page_layout.addWidget(self.next_btn)
    page_layout.addStretch()
    layout.addLayout(page_layout)

    self.refresh_data()

  def _total_pages(self):
    if self._total_count == 0:
      return 1
    return (self._total_count + PAGE_SIZE - 1) // PAGE_SIZE

  def _prev_page(self):
    if self._current_page > 0:
      self._current_page -= 1
      self._load_page()

  def _next_page(self):
    if self._current_page < self._total_pages() - 1:
      self._current_page += 1
      self._load_page()

  def refresh_data(self):
    """Reset to page 0 and reload — called after add/delete/edit."""
    self._current_page = 0
    self._load_page()

  def _reload_current_page(self):
    """Reload the current page, clamping to last valid page after deletions."""
    self._current_page = min(self._current_page, max(0, self._total_pages() - 1))
    self._load_page()

  def _load_page(self):
    totals = self.db.get_transaction_totals()
    self._total_count = totals['cnt']
    total_change = totals['total']

    transactions = self.db.get_transactions_page(self._current_page, PAGE_SIZE)
    self.table.setRowCount(len(transactions))

    for row, txn in enumerate(transactions):
      change = txn['change']
      self.table.setItem(row, 0, QTableWidgetItem(str(txn['id'])))
      self.table.setItem(row, 1, QTableWidgetItem(str(txn['date'])))
      self.table.setItem(row, 2, QTableWidgetItem(txn['reason']))

      amount_item = QTableWidgetItem(f"{change:+,}")
      if change > 0:
        amount_item.setForeground(QColor(0, 128, 0))
      elif change < 0:
        amount_item.setForeground(QColor(200, 0, 0))
      amount_item.setTextAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)
      self.table.setItem(row, 3, amount_item)

      self.table.setItem(row, 4, QTableWidgetItem(txn['description'] or ""))

    # Pagination controls
    total_pages = self._total_pages()
    self.page_label.setText(f"Page {self._current_page + 1} of {total_pages}  ({self._total_count} transactions)")
    self.prev_btn.setEnabled(self._current_page > 0)
    self.next_btn.setEnabled(self._current_page < total_pages - 1)

    # Summary
    starting_balance = int(self.db.get_setting('starting_balance', '0'))
    current_balance = starting_balance + total_change
    balance_color = "green" if current_balance >= 0 else "red"
    change_color = "green" if total_change >= 0 else "red"
    self.summary_label.setText(
      f"<b>Balance: <span style='color:{balance_color}'>{current_balance:,}</span></b> | "
      f"Net: <span style='color:{change_color}'>{total_change:+,}</span>"
    )

  def _delete_transaction(self):
    selected = self.table.selectedItems()
    if not selected:
      QMessageBox.warning(self, "No Selection", "Select a transaction to delete first.")
      return

    row = selected[0].row()
    txn_id = int(self.table.item(row, 0).text())

    reply = QMessageBox.question(
      self, "Confirm Delete",
      f"Delete transaction #{txn_id}? This action cannot be undone.\n\n"
      "(Well, technically you could re-add it, but you get the point.)",
      QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No
    )

    if reply == QMessageBox.StandardButton.Yes:
      try:
        self.db.delete_transaction(txn_id)
        self._reload_current_page()
      except Exception as e:
        QMessageBox.critical(self, "Database Error", f"Failed to delete transaction: {e}")

  def _edit_transaction(self):
    selected = self.table.selectedItems()
    if not selected:
      QMessageBox.warning(self, "No Selection", "Select a transaction to edit first.")
      return

    row = selected[0].row()
    txn_id = int(self.table.item(row, 0).text())

    transaction = self.db.get_transaction(txn_id)
    if not transaction:
      QMessageBox.critical(self, "Error", "Transaction not found. Did it vanish into the void?")
      return

    dialog = EditTransactionDialog(self, self.db, transaction)
    if dialog.exec() == QDialog.DialogCode.Accepted:
      values = dialog.get_values()
      try:
        self.db.update_transaction(
          txn_id,
          values['reason_id'],
          values['change'],
          values['description'],
          values['date']
        )
        self._reload_current_page()
      except Exception as e:
        QMessageBox.critical(self, "Database Error", f"Failed to update transaction: {e}")
