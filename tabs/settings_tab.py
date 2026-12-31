from PyQt6.QtWidgets import (
  QWidget, QVBoxLayout, QHBoxLayout, QLabel, QPushButton,
  QSpinBox, QGroupBox, QFormLayout
)


class SettingsTab(QWidget):
  """Tab for app settings. Currently just starting balance, but dreams are free."""
  
  def __init__(self, db_manager, on_settings_changed=None):
    super().__init__()
    self.db = db_manager
    self.on_settings_changed = on_settings_changed
    self._setup_ui()
    self._load_settings()
  
  def _setup_ui(self):
    layout = QVBoxLayout(self)
    
    # Starting balance group
    balance_group = QGroupBox("Starting Balance")
    balance_layout = QFormLayout(balance_group)
    
    balance_input_layout = QHBoxLayout()
    self.balance_input = QSpinBox()
    self.balance_input.setRange(0, 999999999)
    self.balance_input.setValue(0)
    balance_input_layout.addWidget(self.balance_input)
    balance_input_layout.addWidget(QLabel("(the amount you had before tracking)"))
    balance_input_layout.addStretch()
    balance_layout.addRow("Amount:", balance_input_layout)
    
    self.save_btn = QPushButton("Save Settings")
    self.save_btn.clicked.connect(self._save_settings)
    balance_layout.addRow(self.save_btn)
    
    layout.addWidget(balance_group)
    
    # Info label
    info_label = QLabel(
      "<i>The starting balance is added to your transaction total "
      "to show your current balance.</i>"
    )
    info_label.setWordWrap(True)
    layout.addWidget(info_label)
    
    layout.addStretch()
  
  def _load_settings(self):
    starting_balance = self.db.get_setting('starting_balance', '0')
    self.balance_input.setValue(int(starting_balance))
  
  def _save_settings(self):
    self.db.set_setting('starting_balance', self.balance_input.value())
    if self.on_settings_changed:
      self.on_settings_changed()