export type SaveStatus = 'saved' | 'saving' | 'error' | 'conflict';

/** The part of FileSystemFileHandle that saving needs. */
export interface WritableTarget {
  getFile(): Promise<{ lastModified: number }>;
  createWritable(): Promise<{
    write(data: Uint8Array<ArrayBuffer>): Promise<void>;
    close(): Promise<void>;
    abort(): Promise<void>;
  }>;
}

/**
 * Writes whole-file snapshots, one at a time. Only the newest waiting snapshot
 * is written, and nothing is written once someone else has changed the file.
 */
export class FileSaver {
  status: SaveStatus = 'saved';
  private pending: Uint8Array<ArrayBuffer> | null = null;
  private running: Promise<void> | null = null;

  constructor(
    private readonly target: WritableTarget,
    private lastModified: number,
    private readonly onStatus: (status: SaveStatus) => void = () => {},
  ) {}

  save(bytes: Uint8Array): Promise<void> {
    if (this.status === 'conflict') return Promise.resolve();
    this.pending = new Uint8Array(bytes);
    return this.flush();
  }

  /** Also used to retry after a failed write. */
  flush(): Promise<void> {
    this.running ??= this.drain().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async drain(): Promise<void> {
    while (this.pending && this.status !== 'conflict') {
      const bytes = this.pending;
      this.pending = null;
      this.setStatus('saving');
      try {
        if ((await this.target.getFile()).lastModified !== this.lastModified) {
          this.pending = bytes;
          this.setStatus('conflict');
          return;
        }
        await this.write(bytes);
        this.lastModified = (await this.target.getFile()).lastModified;
      } catch {
        // Keep the newest snapshot so that a retry writes it.
        this.pending ??= bytes;
        this.setStatus('error');
        return;
      }
    }
    if (this.status !== 'conflict') this.setStatus('saved');
  }

  private async write(bytes: Uint8Array<ArrayBuffer>): Promise<void> {
    const writable = await this.target.createWritable();
    try {
      await writable.write(bytes);
      await writable.close();
    } catch (error) {
      await writable.abort().catch(() => {});
      throw error;
    }
  }

  private setStatus(status: SaveStatus): void {
    this.status = status;
    this.onStatus(status);
  }
}
