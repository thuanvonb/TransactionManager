import sqlite3


class DatabaseManager:
  """
  Handles all the database dirty work so the UI can stay blissfully ignorant.
  """
  def __init__(self, db_path='transaction_log.db'):
    self.db_path = db_path
    self.conn = sqlite3.connect(db_path)
    self.conn.row_factory = sqlite3.Row
    self._ensure_tables()
  
  def _ensure_tables(self):
    """Creates tables if they don't exist. Because paranoia is a virtue."""
    cursor = self.conn.cursor()
    cursor.execute('''
      CREATE TABLE IF NOT EXISTS TransactionReason (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reason TEXT NOT NULL
      )
    ''')
    cursor.execute('''
      CREATE TABLE IF NOT EXISTS TransactionLog (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reason_id INTEGER,
        change INTEGER NOT NULL,
        description TEXT,
        date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (reason_id) REFERENCES TransactionReason(id)
          ON DELETE SET NULL ON UPDATE CASCADE
      )
    ''')
    cursor.execute('''
      CREATE TABLE IF NOT EXISTS Settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )
    ''')
    cursor.execute('''
      CREATE TABLE IF NOT EXISTS Subscription (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        amount INTEGER NOT NULL,
        next_payment_date TEXT NOT NULL,
        cycle_value INTEGER NOT NULL,
        cycle_unit TEXT NOT NULL,
        reason_id INTEGER,
        FOREIGN KEY (reason_id) REFERENCES TransactionReason(id)
          ON DELETE SET NULL ON UPDATE CASCADE
      )
    ''')
    self.conn.commit()
  
  def get_setting(self, key, default=None):
    cursor = self.conn.cursor()
    cursor.execute('SELECT value FROM Settings WHERE key = ?', (key,))
    row = cursor.fetchone()
    return row['value'] if row else default
  
  def set_setting(self, key, value):
    cursor = self.conn.cursor()
    cursor.execute(
      'INSERT OR REPLACE INTO Settings (key, value) VALUES (?, ?)',
      (key, str(value))
    )
    self.conn.commit()
  
  def get_all_reasons(self):
    cursor = self.conn.cursor()
    cursor.execute('SELECT id, reason FROM TransactionReason ORDER BY id')
    return cursor.fetchall()
  
  def add_reason(self, reason_text):
    cursor = self.conn.cursor()
    cursor.execute('INSERT INTO TransactionReason (reason) VALUES (?)', (reason_text,))
    self.conn.commit()
    return cursor.lastrowid
  
  def delete_reason(self, reason_id):
    cursor = self.conn.cursor()
    cursor.execute('PRAGMA foreign_keys = ON')
    cursor.execute('DELETE FROM TransactionReason WHERE id = ?', (reason_id,))
    self.conn.commit()
  
  def update_reason(self, reason_id, reason_text):
    cursor = self.conn.cursor()
    cursor.execute(
      'UPDATE TransactionReason SET reason = ? WHERE id = ?',
      (reason_text, reason_id)
    )
    self.conn.commit()
  
  def delete_transaction(self, transaction_id):
    cursor = self.conn.cursor()
    cursor.execute('DELETE FROM TransactionLog WHERE id = ?', (transaction_id,))
    self.conn.commit()
  
  def update_transaction(self, transaction_id, reason_id, change, description, date):
    cursor = self.conn.cursor()
    cursor.execute(
      'UPDATE TransactionLog SET reason_id = ?, change = ?, description = ?, date = ? WHERE id = ?',
      (reason_id, change, description, date, transaction_id)
    )
    self.conn.commit()
  
  def get_transaction(self, transaction_id):
    cursor = self.conn.cursor()
    cursor.execute(
      'SELECT id, reason_id, change, description, date FROM TransactionLog WHERE id = ?',
      (transaction_id,)
    )
    return cursor.fetchone()
  
  def add_transaction(self, reason_id, change, description, date):
    cursor = self.conn.cursor()
    cursor.execute(
      'INSERT INTO TransactionLog (reason_id, change, description, date) VALUES (?, ?, ?, ?)',
      (reason_id, change, description, date)
    )
    self.conn.commit()
    return cursor.lastrowid
  
  def get_all_transactions(self):
    cursor = self.conn.cursor()
    cursor.execute('''
      SELECT tl.id, COALESCE(tr.reason, 'Unknown') as reason, tl.change, tl.description, tl.date
      FROM TransactionLog tl
      LEFT JOIN TransactionReason tr ON tl.reason_id = tr.id
      ORDER BY tl.date DESC, tl.id DESC
    ''')
    return cursor.fetchall()

  def get_transactions_page(self, page, page_size):
    cursor = self.conn.cursor()
    cursor.execute('''
      SELECT tl.id, COALESCE(tr.reason, 'Unknown') as reason, tl.change, tl.description, tl.date
      FROM TransactionLog tl
      LEFT JOIN TransactionReason tr ON tl.reason_id = tr.id
      ORDER BY tl.date DESC, tl.id DESC
      LIMIT ? OFFSET ?
    ''', (page_size, page * page_size))
    return cursor.fetchall()

  def get_transaction_totals(self):
    """Returns (count, sum_of_changes) for the summary bar."""
    cursor = self.conn.cursor()
    cursor.execute('SELECT COUNT(*) as cnt, COALESCE(SUM(change), 0) as total FROM TransactionLog')
    return cursor.fetchone()
  
  def close(self):
    self.conn.close()
  
  # Subscription methods
  def get_all_subscriptions(self):
    cursor = self.conn.cursor()
    cursor.execute('''
      SELECT s.*, COALESCE(tr.reason, 'Unknown') as reason_name
      FROM Subscription s
      LEFT JOIN TransactionReason tr ON s.reason_id = tr.id
      ORDER BY next_payment_date
    ''')
    return cursor.fetchall()
  
  def get_subscription(self, subscription_id):
    cursor = self.conn.cursor()
    cursor.execute('SELECT * FROM Subscription WHERE id = ?', (subscription_id,))
    return cursor.fetchone()
  
  def add_subscription(self, name, description, amount, next_payment_date, cycle_value, cycle_unit, reason_id):
    cursor = self.conn.cursor()
    cursor.execute(
      '''INSERT INTO Subscription 
         (name, description, amount, next_payment_date, cycle_value, cycle_unit, reason_id) 
         VALUES (?, ?, ?, ?, ?, ?, ?)''',
      (name, description, amount, next_payment_date, cycle_value, cycle_unit, reason_id)
    )
    self.conn.commit()
    return cursor.lastrowid
  
  def update_subscription(self, subscription_id, name, description, amount, next_payment_date, cycle_value, cycle_unit, reason_id):
    cursor = self.conn.cursor()
    cursor.execute(
      '''UPDATE Subscription 
         SET name = ?, description = ?, amount = ?, next_payment_date = ?, 
             cycle_value = ?, cycle_unit = ?, reason_id = ?
         WHERE id = ?''',
      (name, description, amount, next_payment_date, cycle_value, cycle_unit, reason_id, subscription_id)
    )
    self.conn.commit()
  
  def delete_subscription(self, subscription_id):
    cursor = self.conn.cursor()
    cursor.execute('DELETE FROM Subscription WHERE id = ?', (subscription_id,))
    self.conn.commit()
  
  def renew_subscription(self, subscription_id, renew_date=None):
    """Mark subscription as renewed: add transaction and advance next payment date."""
    sub = self.get_subscription(subscription_id)
    if not sub:
      return None

    if renew_date is None:
      renew_date = sub['next_payment_date']
    
    # Add transaction with subscription's reason_id
    cursor = self.conn.cursor()
    cursor.execute(
      'INSERT INTO TransactionLog (reason_id, change, description, date) VALUES (?, ?, ?, ?)',
      (sub['reason_id'], -abs(sub['amount']), sub['name'], renew_date)
    )
    
    # Calculate next payment date
    from datetime import datetime
    from dateutil.relativedelta import relativedelta
    
    current_date = datetime.strptime(renew_date, '%Y-%m-%d')
    if sub['cycle_unit'] == 'days':
      next_date = current_date + relativedelta(days=sub['cycle_value'])
    else:  # months
      next_date = current_date + relativedelta(months=sub['cycle_value'])
    
    # Update subscription with new next payment date
    cursor.execute(
      'UPDATE Subscription SET next_payment_date = ? WHERE id = ?',
      (next_date.strftime('%Y-%m-%d'), subscription_id)
    )
    
    self.conn.commit()
    return cursor.lastrowid