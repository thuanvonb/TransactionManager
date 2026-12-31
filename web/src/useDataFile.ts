import { useCallback, useEffect, useRef, useState } from 'react';
import { download } from './storage/download';
import { claimEditorLock } from './storage/editorLock';
import type { SaveStatus } from './storage/fileSaver';
import { recallHandle, rememberHandle } from './storage/handleStore';
import { Session } from './storage/session';
import { loadSqlite } from './storage/sqlite';

const TYPES = [{ description: 'SQLite database', accept: { 'application/vnd.sqlite3': ['.db' as const] } }];

export function useDataFile() {
  const [session, setSession] = useState<Session | null>(null);
  const [lastHandle, setLastHandle] = useState<FileSystemFileHandle>();
  const [status, setStatus] = useState<SaveStatus>('saved');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const handleRef = useRef<FileSystemFileHandle | null>(null);

  useEffect(() => {
    // Load early, so that the page keeps working if the server stops later.
    // A failure is reported when a file is opened.
    loadSqlite().catch(() => {});
    recallHandle().then(setLastHandle, () => {});
  }, []);

  useEffect(() => {
    if (status === 'saved') return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [status]);

  const attempt = useCallback(async (action: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      // Closing a file picker is not an error.
      if (!(cause instanceof DOMException && cause.name === 'AbortError')) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    } finally {
      setBusy(false);
    }
  }, []);

  const load = useCallback(async (handle: FileSystemFileHandle) => {
    if (!(await claimEditorLock())) throw new Error('The app is already open in another tab. Close that tab first.');
    const options = { mode: 'readwrite' as const };
    if ((await handle.queryPermission(options)) !== 'granted' && (await handle.requestPermission(options)) !== 'granted') {
      throw new Error('Permission to edit the file was not given.');
    }
    const next = await Session.open(await loadSqlite(), handle, setStatus, download);
    handleRef.current = handle;
    setStatus(next.status);
    setSession((previous) => {
      previous?.close();
      return next;
    });
    setLastHandle(handle);
    // The file is open even if the browser cannot remember it.
    await rememberHandle(handle).catch(() => {});
  }, []);

  return {
    session,
    status,
    error,
    busy,
    lastName: lastHandle?.name,
    openFile: () => attempt(async () => load((await window.showOpenFilePicker({ types: TYPES }))[0])),
    createFile: () =>
      attempt(async () => load(await window.showSaveFilePicker({ types: TYPES, suggestedName: 'transaction_log.db' }))),
    reopen: () =>
      attempt(async () => {
        if (lastHandle) await load(lastHandle);
      }),
    reload: () =>
      attempt(async () => {
        if (handleRef.current) await load(handleRef.current);
      }),
    revision,
    /** Applies a change and starts saving it. Returns why it was refused, or ''. */
    change: (apply: Parameters<Session['change']>[0]): string => {
      if (!session) return 'No file is open.';
      if (session.status === 'conflict') return 'The file changed on disk. Reload it first.';
      try {
        // Saving reports through `status`; only the change itself can throw here.
        void session.change(apply);
      } catch (cause) {
        return cause instanceof Error ? cause.message : String(cause);
      }
      setRevision((value) => value + 1);
      return '';
    },
    retry: () => attempt(async () => session!.retry()),
  };
}
