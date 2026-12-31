import initSqlJs, { type SqlJsStatic } from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';

let loading: Promise<SqlJsStatic> | null = null;

/**
 * The file is fetched here because sql.js remembers a failed load for good,
 * which would leave the page unable to retry.
 */
async function load(): Promise<SqlJsStatic> {
  let wasmBinary: ArrayBuffer;
  try {
    const response = await fetch(wasmUrl);
    if (!response.ok) throw new Error(response.statusText);
    wasmBinary = await response.arrayBuffer();
  } catch {
    throw new Error('Could not load the database engine. Check that the app server is running, then try again.');
  }
  return initSqlJs({ wasmBinary });
}

export function loadSqlite(): Promise<SqlJsStatic> {
  loading ??= load().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
