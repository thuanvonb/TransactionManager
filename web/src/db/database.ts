import type { Database, SqlJsStatic } from 'sql.js';
import { migrate, SCHEMA_VERSION, schemaVersion } from './schema';

export class UnsupportedFileError extends Error {}

export interface OpenedDatabase {
  db: Database;
  /** The schema changed, so the file has to be written back. */
  migrated: boolean;
}

function enableForeignKeys(db: Database): void {
  db.run('PRAGMA foreign_keys = ON');
}

/** Empty bytes give a new database. A file that is not ours is refused, not altered. */
export function openDatabase(SQL: SqlJsStatic, bytes: Uint8Array): OpenedDatabase {
  const isNew = bytes.length === 0;
  const db = new SQL.Database(isNew ? undefined : bytes);
  try {
    let version: number;
    let tables: unknown[];
    try {
      version = schemaVersion(db);
      tables = db.exec("SELECT name FROM sqlite_master WHERE type = 'table'")[0]?.values.flat() ?? [];
    } catch {
      throw new UnsupportedFileError('This file is not a SQLite database.');
    }
    if (version > SCHEMA_VERSION) {
      throw new UnsupportedFileError('This file was saved by a newer version of the app.');
    }
    if (tables.length > 0 && !tables.includes('TransactionLog')) {
      throw new UnsupportedFileError('This database does not belong to Transaction Manager.');
    }
    const migrated = isNew || version < SCHEMA_VERSION;
    if (migrated) migrate(db);
    enableForeignKeys(db);
    return { db, migrated };
  } catch (error) {
    db.close();
    throw error;
  }
}

export function exportDatabase(db: Database): Uint8Array {
  const bytes = db.export();
  // export() closes and reopens the database, which resets pragmas.
  enableForeignKeys(db);
  return bytes;
}

/** Runs the changes in one SQLite transaction. */
export function transact(db: Database, change: (db: Database) => void): void {
  db.run('BEGIN');
  try {
    change(db);
    db.run('COMMIT');
  } catch (error) {
    db.run('ROLLBACK');
    throw error;
  }
}
