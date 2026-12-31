from PyQt6.QtWidgets import (
  QWidget, QVBoxLayout, QHBoxLayout, QLineEdit, QPushButton,
  QTableWidget, QTableWidgetItem, QMessageBox, QGroupBox, QFormLayout,
  QDialog, QDialogButtonBox
)


class EditReasonDialog(QDialog):
  """Dialog for editing a reason. Because inline editing is for the weak."""
  
  def __init__(self, parent, current_text):
    super().__init__(parent)
    self.setWindowTitle("Edit Reason")
    self.setMinimumWidth(300)
    
    layout = QVBoxLayout(self)
    
    form_layout = QFormLayout()
    self.reason_input = QLineEdit()
    self.reason_input.setText(current_text)
    self.reason_input.selectAll()
    form_layout.addRow("Reason:", self.reason_input)
    layout.addLayout(form_layout)
    
    buttons = QDialogButtonBox(
      QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel
    )
    buttons.accepted.connect(self.accept)
    buttons.rejected.connect(self.reject)
    layout.addWidget(buttons)
  
  def get_reason(self):
    return self.reason_input.text().strip()


class ReasonTab(QWidget):
  """Tab for adding transaction reasons. Because one table wasn't enough."""
  
  def __init__(self, db_manager, on_reason_changed=None):
    super().__init__()
    self.db = db_manager
    self.on_reason_changed = on_reason_changed
    self._setup_ui()
  
  def _setup_ui(self):
    layout = QVBoxLayout(self)
    
    # Input group
    input_group = QGroupBox("Add New Reason")
    input_layout = QFormLayout(input_group)
    
    self.reason_input = QLineEdit()
    self.reason_input.setPlaceholderText("e.g., 'Payment received', 'Impulse purchase regret'")
    self.reason_input.returnPressed.connect(self._add_reason)
    input_layout.addRow("Reason:", self.reason_input)
    
    self.add_btn = QPushButton("Add Reason")
    self.add_btn.clicked.connect(self._add_reason)
    input_layout.addRow(self.add_btn)
    
    layout.addWidget(input_group)
    
    # Existing reasons list
    list_group = QGroupBox("Existing Reasons")
    list_layout = QVBoxLayout(list_group)
    
    self.reasons_table = QTableWidget()
    self.reasons_table.setColumnCount(2)
    self.reasons_table.setHorizontalHeaderLabels(["ID", "Reason"])
    self.reasons_table.horizontalHeader().setStretchLastSection(True)
    self.reasons_table.setEditTriggers(QTableWidget.EditTrigger.NoEditTriggers)
    self.reasons_table.setSelectionBehavior(QTableWidget.SelectionBehavior.SelectRows)
    self.reasons_table.hideColumn(0)
    list_layout.addWidget(self.reasons_table)
    
    # Buttons
    btn_layout = QHBoxLayout()
    self.edit_btn = QPushButton("Edit Selected")
    self.edit_btn.clicked.connect(self._edit_reason)
    btn_layout.addWidget(self.edit_btn)
    
    self.delete_btn = QPushButton("Delete Selected")
    self.delete_btn.clicked.connect(self._delete_reason)
    btn_layout.addWidget(self.delete_btn)
    
    btn_layout.addStretch()
    list_layout.addLayout(btn_layout)
    
    layout.addWidget(list_group)
    self._refresh_reasons()
  
  def _add_reason(self):
    reason_text = self.reason_input.text().strip()
    if not reason_text:
      QMessageBox.warning(
        self, "Validation Error",
        "Please enter a reason. Empty reasons are philosophically interesting but practically useless."
      )
      return
    
    try:
      self.db.add_reason(reason_text)
      self.reason_input.clear()
      self._refresh_reasons()
      if self.on_reason_changed:
        self.on_reason_changed()
    except Exception as e:
      QMessageBox.critical(self, "Database Error", f"Failed to add reason: {e}")
  
  def _edit_reason(self):
    selected = self.reasons_table.selectedItems()
    if not selected:
      QMessageBox.warning(
        self, "No Selection",
        "Select a reason to edit first."
      )
      return
    
    row = selected[0].row()
    reason_id = int(self.reasons_table.item(row, 0).text())
    current_text = self.reasons_table.item(row, 1).text()
    
    dialog = EditReasonDialog(self, current_text)
    if dialog.exec() == QDialog.DialogCode.Accepted:
      new_text = dialog.get_reason()
      if not new_text:
        QMessageBox.warning(self, "Validation Error", "Reason cannot be empty.")
        return
      
      try:
        self.db.update_reason(reason_id, new_text)
        self._refresh_reasons()
        if self.on_reason_changed:
          self.on_reason_changed()
      except Exception as e:
        QMessageBox.critical(self, "Database Error", f"Failed to update reason: {e}")
  
  def _delete_reason(self):
    selected = self.reasons_table.selectedItems()
    if not selected:
      QMessageBox.warning(
        self, "No Selection",
        "Select a reason to delete. I can't read your mind... yet."
      )
      return
    
    row = selected[0].row()
    reason_id = int(self.reasons_table.item(row, 0).text())
    reason_text = self.reasons_table.item(row, 1).text()
    
    reply = QMessageBox.question(
      self, "Confirm Delete",
      f"Delete reason '{reason_text}'?\n\nTransactions using this reason will show as 'Unknown'.",
      QMessageBox.StandardButton.Yes | QMessageBox.StandardButton.No
    )
    
    if reply == QMessageBox.StandardButton.Yes:
      try:
        self.db.delete_reason(reason_id)
        self._refresh_reasons()
        if self.on_reason_changed:
          self.on_reason_changed()
      except Exception as e:
        QMessageBox.critical(self, "Database Error", f"Failed to delete reason: {e}")
  
  def _refresh_reasons(self):
    reasons = self.db.get_all_reasons()
    self.reasons_table.setRowCount(len(reasons))
    for row, reason in enumerate(reasons):
      self.reasons_table.setItem(row, 0, QTableWidgetItem(str(reason['id'])))
      self.reasons_table.setItem(row, 1, QTableWidgetItem(reason['reason']))