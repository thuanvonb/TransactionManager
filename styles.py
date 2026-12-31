APP_STYLESHEET = """
QMainWindow {
  background-color: #ffffff;
}
QWidget {
  background-color: #ffffff;
  color: #333333;
}
QGroupBox {
  font-weight: bold;
  border: 1px solid #d0d0d0;
  border-radius: 5px;
  margin-top: 10px;
  padding-top: 10px;
  background-color: #fafafa;
}
QGroupBox::title {
  subcontrol-origin: margin;
  left: 10px;
  padding: 0 5px;
  color: #444444;
}
QPushButton {
  background-color: #0078d4;
  color: white;
  border: none;
  padding: 8px 16px;
  border-radius: 4px;
  font-weight: bold;
}
QPushButton:hover {
  background-color: #106ebe;
}
QPushButton:pressed {
  background-color: #005a9e;
}
QPushButton:disabled {
  background-color: #cccccc;
  color: #888888;
}
QLineEdit, QTextEdit, QSpinBox, QComboBox, QDateEdit {
  background-color: #ffffff;
  border: 1px solid #c0c0c0;
  border-radius: 3px;
  padding: 5px;
  color: #333333;
}
QLineEdit:focus, QTextEdit:focus, QSpinBox:focus, QComboBox:focus, QDateEdit:focus {
  border: 1px solid #0078d4;
}
QComboBox::drop-down {
  border: none;
  padding-right: 8px;
}
QTableWidget {
  background-color: #ffffff;
  alternate-background-color: #f5f5f5;
  gridline-color: #e0e0e0;
  selection-background-color: #cce4f7;
  selection-color: #333333;
}
QHeaderView::section {
  background-color: #f0f0f0;
  padding: 6px;
  border: none;
  border-bottom: 1px solid #d0d0d0;
  border-right: 1px solid #d0d0d0;
  font-weight: bold;
  color: #444444;
}
QTabWidget::pane {
  border: 1px solid #d0d0d0;
  background-color: #ffffff;
}
QTabBar::tab {
  background-color: #e8e8e8;
  padding: 8px 16px;
  margin-right: 2px;
  border-top-left-radius: 4px;
  border-top-right-radius: 4px;
  color: #555555;
}
QTabBar::tab:selected {
  background-color: #ffffff;
  border: 1px solid #d0d0d0;
  border-bottom: none;
  color: #0078d4;
  font-weight: bold;
}
QTabBar::tab:hover:!selected {
  background-color: #f0f0f0;
}
QScrollBar:vertical {
  background-color: #f0f0f0;
  width: 12px;
  border-radius: 6px;
}
QScrollBar::handle:vertical {
  background-color: #c0c0c0;
  border-radius: 6px;
  min-height: 20px;
}
QScrollBar::handle:vertical:hover {
  background-color: #a0a0a0;
}
"""