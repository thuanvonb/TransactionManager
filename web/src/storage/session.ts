import type { Database, SqlJsStatic } from 'sql.js';
import { exportDatabase, openDatabase, transact } from '../db/database';
import { FileSaver, type SaveStatus } from './fileSaver';

/** One open data file: the database in memory and the file it is saved to. */
export class Session {
  private constructor(
    readonly name: string,
    readonly db: Database,
    private readonly saver: FileSaver,
  ) {}

  static async open(
    SQL: SqlJsStatic,
    handle: FileSystemFileHandle,
    onStatus: (status: SaveStatus) => void,
    backup: (name: string, bytes: Uint8Array<ArrayBuffer>) => void,
  ): Promise<Session> {
    const file = await handle.getFile();
    const bytes = new Uint8Array(await file.arrayBuffer());
    const { db, migrated } = openDatabase(SQL, bytes);
    const session = new Session(handle.name, db, new FileSaver(handle, file.lastModified, onStatus));
    if (migrated) {
      if (bytes.length > 0) backup(`backup-of-${handle.name}`, bytes);
      await session.saver.save(exportDatabase(db));
    }
    return session;
  }

  get status(): SaveStatus {
    return this.saver.status;
  }

  /** Applies a change and saves it. Refused after a conflict, when saving has stopped. */
  change(apply: (db: Database) => void): Promise<void> {
    if (this.saver.status === 'conflict') {
      return Promise.reject(new Error('The file changed on disk. Reload it first.'));
    }
    transact(this.db, apply);
    return this.saver.save(exportDatabase(this.db));
  }

  retry(): Promise<void> {
    return this.saver.flush();
  }

  close(): void {
    this.db.close();
  }
}
