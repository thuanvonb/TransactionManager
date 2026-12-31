import sys
from PyQt6.QtWidgets import QApplication, QMainWindow, QWidget, QVBoxLayout, QTabWidget

from database import DatabaseManager
from tabs import ReasonTab, TransactionTab, ViewTab, SettingsTab, VisualizeTab, SubscriptionTab
from styles import APP_STYLESHEET


class MainWindow(QMainWindow):
  """The main window. Where all tabs come to coexist in harmony."""
  
  def __init__(self):
    super().__init__()
    self.setWindowTitle("Transaction Manager - PyQt Edition™")
    self.setMinimumSize(800, 600)
    
    self.db = DatabaseManager()
    self._setup_ui()
  
  def _setup_ui(self):
    central = QWidget()
    self.setCentralWidget(central)
    layout = QVBoxLayout(central)
    
    # Create tabs
    self.tabs = QTabWidget()
    
    # View tab (first, since it's probably most used)
    self.view_tab = ViewTab(self.db)
    self.tabs.addTab(self.view_tab, "📊 View Transactions")
    
    # Visualize tab
    self.visualize_tab = VisualizeTab(self.db)
    self.tabs.addTab(self.visualize_tab, "📈 Charts")
    
    # Transaction tab
    self.transaction_tab = TransactionTab(
      self.db,
      on_transaction_added=self._on_transaction_changed
    )
    self.tabs.addTab(self.transaction_tab, "💰 Add Transaction")
    
    # Reason tab
    self.reason_tab = ReasonTab(
      self.db,
      on_reason_changed=self._on_reason_changed
    )
    self.tabs.addTab(self.reason_tab, "📝 Manage Reasons")
    
    # Subscription tab
    self.subscription_tab = SubscriptionTab(
      self.db,
      on_subscription_renewed=self._on_transaction_changed
    )
    self.tabs.addTab(self.subscription_tab, "🔄 Subscriptions")
    
    # Settings tab
    self.settings_tab = SettingsTab(
      self.db,
      on_settings_changed=self._on_settings_changed
    )
    self.tabs.addTab(self.settings_tab, "⚙️ Settings")
    
    layout.addWidget(self.tabs)
  
  def _on_reason_changed(self):
    """Called when reasons are added or deleted."""
    self.transaction_tab.refresh_reasons()
    self.view_tab.refresh_data()
    self.visualize_tab.refresh_charts()
  
  def _on_transaction_changed(self):
    """Called when transactions are added, edited, or deleted."""
    self.view_tab.refresh_data()
    self.visualize_tab.refresh_charts()
  
  def _on_settings_changed(self):
    """Called when settings are saved."""
    self.view_tab.refresh_data()
    self.visualize_tab.refresh_charts()
  
  def closeEvent(self, event):
    self.db.close()
    event.accept()


def main():
  app = QApplication(sys.argv)
  app.setStyleSheet(APP_STYLESHEET)
  
  window = MainWindow()
  window.showMaximized()
  
  sys.exit(app.exec())


if __name__ == '__main__':
  main()