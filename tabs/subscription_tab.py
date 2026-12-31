from PyQt6.QtWidgets import (
  QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
  QTableWidget, QTableWidgetItem, QHeaderView, QMessageBox,
  QDialog, QDialogButtonBox, QFormLayout, QLineEdit, QSpinBox,
  QTextEdit, QDateEdit, QComboBox, QGroupBox
)
from PyQt6.QtCore import Qt, QDate
from PyQt6.QtGui import QColor


class SubscriptionDialog(QDialog):
  """Dialog for adding/editing a subscription. Your recurring financial commitments."""
  
  def __init__(self, parent, db_manager, subscription=None):
    super().__init__(parent)
    self.db = db_manager
    self.setWindowTitle("Edit Subscription" if subscription else "Add Subscription")
    self.setMinimumWidth(400)
    
    layout = QVBoxLayout(self)
    form_layout = QFormLayout()
    
    # Name
    self.name_input = QLineEdit()
    self.name_input.setPlaceholderText("e.g., Netflix, Spotify, Gym membership you never use")
    if subscription:
      self.name_input.setText(subscription['name'])
    form_layout.addRow("Name:", self.name_input)
    
    # Description
    self.description_input = QTextEdit()
    self.description_input.setMaximumHeight(60)
    self.description_input.setPlaceholderText("Optional details...")
    if subscription:
      self.description_input.setText(subscription['description'] or "")
    form_layout.addRow("Description:", self.description_input)
    
    # Reason dropdown
    self.reason_combo = QComboBox()
    self.reason_combo.addItem("-- No reason --", None)
    reasons = self.db.get_all_reasons()
    current_reason_id = subscription['reason_id'] if subscription else None
    selected_index = 0
    for i, reason in enumerate(reasons):
      self.reason_combo.addItem(reason['reason'], reason['id'])
      if reason['id'] == current_reason_id:
        selected_index = i + 1  # +1 because of "No reason" at index 0
    self.reason_combo.setCurrentIndex(selected_index)
    form_layout.addRow("Reason:", self.reason_combo)
    
    # Amount
    self.amount_input = QSpinBox()
    self.amount_input.setRange(1, 999999999)
    self.amount_input.setValue(subscription['amount'] if subscription else 0)
    form_layout.addRow("Amount:", self.amount_input)
    
    # Next payment date
    self.date_input = QDateEdit()
    self.date_input.setCalendarPopup(True)
    self.date_input.setDisplayFormat("yyyy-MM-dd")
    if subscription:
      self.date_input.setDate(QDate.fromString(subscription['next_payment_date'], "yyyy-MM-dd"))
    else:
      self.date_input.setDate(QDate.currentDate())
    form_layout.addRow("Next Payment:", self.date_input)
    
    # Cycle
    cycle_layout = QHBoxLayout()
    self.cycle_value_input = QSpinBox()
    self.cycle_value_input.setRange(1, 365)
    self.cycle_value_input.setValue(subscription['cycle_value'] if subscription else 1)
    cycle_layout.addWidget(self.cycle_value_input)
    
    self.cycle_unit_input = QComboBox()
    self.cycle_unit_input.addItem("Days", "days")
    self.cycle_unit_input.addItem("Months", "months")
    if subscription:
      index = 0 if subscription['cycle_unit'] == 'days' else 1
      self.cycle_unit_input.setCurrentIndex(index)
    else:
      self.cycle_unit_input.setCurrentIndex(1)  # Default to months
    cycle_layout.addWidget(self.cycle_unit_input)
    cycle_layout.addStretch()
    form_layout.addRow("Cycle:", cycle_layout)
    
    layout.addLayout(form_layout)
    
    buttons = QDialogButtonBox(
      QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel
    )
    buttons.accepted.connect(self.accept)
    buttons.rejected.connect(self.reject)
    layout.addWidget(buttons)
  
  def get_values(self):
    return {
      'name': self.name_input.text().strip(),
      'description': self.description_input.toPlainText().strip() or None,
      'reason_id': self.reason_combo.currentData(),
      'amount': self.amount_input.value(),
      'next_payment_date': self.date_input.date().toString("yyyy-MM-dd"),
      'cycle_value': self.cycle_value_input.value(),
      'cycle_unit': self.cycle_unit_input.currentData()
    }


class SubscriptionTab(QWidget):
  """Tab for managing subscriptions. Face your recurring financial demons."""
  
  def __init__(self, db_manager, on_subscription_renewed=None):
    super().__init__()
    self.db = db_manager
    self.on_subscription_renewed = on_subscription_renewed
    self._setup_ui()
  
  def _setup_ui(self):
    layout = QVBoxLayout(self)
    
    # Add button at top
    top_btn_layout = QHBoxLayout()
    self.add_btn = QPushButton("Add Subscription")
    self.add_btn.clicked.connect(self._add_subscription)
    top_btn_layout.addWidget(self.add_btn)
    top_btn_layout.addStretch()
    layout.addLayout(top_btn_layout)
    
    # Subscriptions table
    self.table = QTableWidget()
    self.table.setColumnCount(7)
    self.table.setHorizontalHeaderLabels([
      "ID", "Name", "Reason", "Amount", "Next Payment", "Cycle", "Description"
    ])
    self.table.horizontalHeader().setSectionResizeMode(QHeaderView.ResizeMode.ResizeToContents)
    self.table.horizontalHeader().setSectionResizeMode(6, QHeaderView.ResizeMode.Stretch)
    self.table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
    self.table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
    self.table.setAlternatingRowColors(True)
    self.table.hideColumn(0)
    layout.addWidget(self.table)
    
    # Action buttons
    btn_layout = QHBoxLayout()
    
    self.renew_btn = QPushButton("Mark as Renewed")
    self.renew_btn.clicked.connect(self._renew_subscription)
    btn_layout.addWidget(self.renew_btn)
    
    self.edit_btn = QPushButton("Edit Selected")
    self.edit_btn.clicked.connect(self._edit_subscription)
    btn_layout.addWidget(self.edit_btn)
    
    self.delete_btn = QPushButton("Delete Selected")
    self.delete_btn.clicked.connect(self._delete_subscription)
    btn_layout.addWidget(self.delete_btn)
    
    btn_layout.addStretch()
    layout.addLayout(btn_layout)
    
    self._refresh_subscriptions()
  
  def _refresh_subscriptions(self):
    subscriptions = self.db.get_all_subscriptions()
    self.table.setRowCount(len(subscriptions))
    
    today = QDate.currentDate()
    
    for row, sub in enumerate(subscriptions):
      self.table.setItem(row, 0, QTableWidgetItem(str(sub['id'])))
      self.table.setItem(row, 1, QTableWidgetItem(sub['name']))
      self.table.setItem(row, 2, QTableWidgetItem(sub['reason_name']))
      
      # Amount (always negative since it's an expense)
      amount_item = QTableWidgetItem(f"-{sub['amount']:,}")
      amount_item.setForeground(QColor(200, 0, 0))
      amount_item.setTextAlignment(Qt.AlignmentFlag.AlignRight | Qt.AlignmentFlag.AlignVCenter)
      self.table.setItem(row, 3, amount_item)
      
      # Next payment date with color coding
      date_item = QTableWidgetItem(sub['next_payment_date'])
      payment_date = QDate.fromString(sub['next_payment_date'], "yyyy-MM-dd")
      if payment_date < today:
        date_item.setForeground(QColor(200, 0, 0))  # Overdue
      elif payment_date <= today.addDays(7):
        date_item.setForeground(QColor(200, 150, 0))  # Due soon
      self.table.setItem(row, 4, date_item)
      
      # Cycle
      cycle_text = f"{sub['cycle_value']} {sub['cycle_unit']}"
      self.table.setItem(row, 5, QTableWidgetItem(cycle_text))
      
      self.table.setItem(row, 6, QTableWidgetItem(sub['description'] or ""))
  
  def _get_selected_id(self):
    selected = self.table.selectedItems()
    if not selected:
      return None
    return int(self.table.item(selected[0].row(), 0).text())
  
  def _add_subscription(self):
    dialog = SubscriptionDialog(self, self.db)
    if dialog.exec() == QDialog.DialogCode.Accepted:
      values = dialog.get_values()
      if not values['name']:
        QMessageBox.warning(self, "Validation Error", "Subscription name is required.")
        return
      
      try:
        self.db.add_subscription(
          values['name'], values['description'], values['amount'],
          values['next_payment_date'], values['cycle_value'], values['cycle_unit'],
          values['reason_id']
        )
        self._refresh_subscriptions()
      except Exception as e:
        QMessageBox.critical(self, "Database Error", f"Failed to add subscription: {e}")
  
  def _edit_subscription(self):
    sub_id = self._get_selected_id()
    if not sub_id:
      QMessageBox.warning(self, "No Selection", "Select a subscription to edit first.")
      return
    
    subscription = self.db.get_subscription(sub_id)
    if not subscription:
      QMessageBox.critical(self, "Error", "Subscription not found.")
      return
    
    dialog = SubscriptionDialog(self, self.db, subscription)
    if dialog.exec() == QDialog.DialogCode.Accepted:
      values = dialog.get_values()
      if not values['name']:
        QMessageBox.warning(self, "Validation Error", "Subscription name is required.")
        return
      
      try:
        self.db.update_subscription(
          sub_id, values['name'], values['description'], values['amount'],
          values['next_payment_date'], values['cycle_value'], values['cycle_unit'],
          values['reason_id']
        )
        self._refresh_subscriptions()
      except Exception as e:
        QMessageBox.critical(self, "Database Error", f"Failed to update subscription: {e}")
  
  def _delete_subscription(self):
    sub_id = self._get_selected_id()
    if not sub_id:
      QMessageBox.warning(self, "No Selection", "Select a subscription to delete first.")
      return
    
    sub = self.db.get_subscription(sub_id)
    reply = QMessageBox.question(
      self, "Confirm Delete",
      f"Delete subscription '{sub['name']}'?\n\nThis won't delete past transactions.",
      QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No
    )
    
    if reply == QMessageBox.StandardButton.Yes:
      try:
        self.db.delete_subscription(sub_id)
        self._refresh_subscriptions()
      except Exception as e:
        QMessageBox.critical(self, "Database Error", f"Failed to delete subscription: {e}")
  
  def _renew_subscription(self):
    sub_id = self._get_selected_id()
    if not sub_id:
      QMessageBox.warning(self, "No Selection", "Select a subscription to renew first.")
      return

    today = QDate.currentDate()
    sub = self.db.get_subscription(sub_id)
    due_date_str = sub['next_payment_date']
    today_str = today.toString("yyyy-MM-dd")

    msg = QMessageBox(self)
    msg.setWindowTitle("Confirm Renewal")
    msg.setText(f"How would you like to renew '{sub['name']}'?")
    msg.setInformativeText(
      f"Due date: {due_date_str}\n"
      f"Today: {today_str}\n\n"
      f"Amount: -{sub['amount']:,}  |  Cycle: {sub['cycle_value']} {sub['cycle_unit']}"
    )

    btn_on_due = msg.addButton("Renewed on due", QMessageBox.ButtonRole.AcceptRole)
    btn_now = msg.addButton("Renew now", QMessageBox.ButtonRole.AcceptRole)
    msg.addButton("Cancel", QMessageBox.ButtonRole.RejectRole)

    msg.exec()
    clicked = msg.clickedButton()

    if clicked == btn_on_due:
      renew_date = due_date_str
    elif clicked == btn_now:
      renew_date = today_str
    else:
      return

    try:
      self.db.renew_subscription(sub_id, renew_date)
      self._refresh_subscriptions()
      if self.on_subscription_renewed:
        self.on_subscription_renewed()
    except Exception as e:
      QMessageBox.critical(self, "Database Error", f"Failed to renew subscription: {e}")