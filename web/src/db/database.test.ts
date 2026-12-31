import initSqlJs, { type SqlJsStatic } from 'sql.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { exportDatabase, openDatabase, transact, UnsupportedFileError } from './database';
import { schemaVersion } from './schema';
import { getStartingBalance, getTotals, setStartingBalance } from './settings';

let SQL: SqlJsStatic;
beforeAll(async () => {
  SQL = await initSqlJs();
});

/** A file as the PyQt app leaves it: no version, no kind column. */
function legacyFile(): Uint8Array {
  const db = new SQL.Database();
  db.exec(`
    CREATE TABLE TransactionReason (id INTEGER PRIMARY KEY AUTOINCREMENT, reason TEXT NOT NULL);
    CREATE TABLE TransactionLog (id INTEGER PRIMARY KEY AUTOINCREMENT, reason_id INTEGER, change INTEGER NOT NULL,
      description TEXT, date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (reason_id) REFERENCES TransactionReason(id) ON DELETE SET NULL ON UPDATE CASCADE);
    CREATE TABLE Settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    INSERT INTO TransactionReason (reason) VALUES ('Salary');
    INSERT INTO TransactionLog (reason_id, change, date) VALUES (1, 500, '2026-01-02');
    INSERT INTO Settings VALUES ('starting_balance', '100');
  `);
  return db.export();
}

describe('openDatabase', () => {
  it('creates a new database from an empty file', () => {
    const { db, migrated } = openDatabase(SQL, new Uint8Array());
    expect(migrated).toBe(true);
    expect(schemaVersion(db)).toBe(1);
    expect(getTotals(db)).toEqual({ count: 0, sum: 0 });
  });

  it('migrates a PyQt file and keeps its data', () => {
    const { db, migrated } = openDatabase(SQL, legacyFile());
    expect(migrated).toBe(true);
    expect(getStartingBalance(db)).toBe(100);
    expect(getTotals(db)).toEqual({ count: 1, sum: 500 });
    expect(db.exec('SELECT kind FROM TransactionLog')[0].values).toEqual([['normal']]);

    const again = openDatabase(SQL, exportDatabase(db));
    expect(again.migrated).toBe(false);
  });

  it('keeps foreign keys on after an export', () => {
    const { db } = openDatabase(SQL, legacyFile());
    exportDatabase(db);
    db.run('DELETE FROM TransactionReason WHERE id = 1');
    expect(db.exec('SELECT reason_id FROM TransactionLog')[0].values).toEqual([[null]]);
  });

  it('refuses a file that is not a database', () => {
    expect(() => openDatabase(SQL, new TextEncoder().encode('hello world, not a database'.repeat(20)))).toThrow(
      UnsupportedFileError,
    );
  });

  it('refuses another app’s database', () => {
    const other = new SQL.Database();
    other.run('CREATE TABLE Notes (body TEXT)');
    expect(() => openDatabase(SQL, other.export())).toThrow(UnsupportedFileError);
  });
});

describe('transact', () => {
  it('rolls back every change when one fails', () => {
    const { db } = openDatabase(SQL, legacyFile());
    expect(() =>
      transact(db, () => {
        setStartingBalance(db, 999);
        db.run('INSERT INTO TransactionLog (change) VALUES (NULL)');
      }),
    ).toThrow();
    expect(getStartingBalance(db)).toBe(100);
  });
});
