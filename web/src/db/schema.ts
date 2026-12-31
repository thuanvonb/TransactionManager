import type { Database } from 'sql.js';

export const SCHEMA_VERSION = 1;

/** The tables the PyQt app creates (database.py), for new and older files. */
const BASE_SCHEMA = `
  CREATE TABLE IF NOT EXISTS TransactionReason (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reason TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS TransactionLog (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    reason_id INTEGER,
    change INTEGER NOT NULL,
    description TEXT,
    date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (reason_id) REFERENCES TransactionReason(id)
      ON DELETE SET NULL ON UPDATE CASCADE
  );
  CREATE TABLE IF NOT EXISTS Settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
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
  );
`;

const TO_VERSION_1 = `
  ALTER TABLE TransactionLog ADD COLUMN kind TEXT NOT NULL DEFAULT 'normal';
  CREATE TABLE SavingAccount (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    label TEXT NOT NULL,
    principal INTEGER NOT NULL,
    interest INTEGER NOT NULL DEFAULT 0,
    opened_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    closed_date TEXT,
    closed_how TEXT,
    transfer_txn_id INTEGER REFERENCES TransactionLog(id) ON DELETE SET NULL
  );
`;

export function schemaVersion(db: Database): number {
  return Number(db.exec('PRAGMA user_version')[0].values[0][0]);
}

export function migrate(db: Database): void {
  db.run('BEGIN');
  try {
    db.exec(BASE_SCHEMA);
    if (schemaVersion(db) < 1) db.exec(TO_VERSION_1);
    db.run(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    db.run('COMMIT');
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}
