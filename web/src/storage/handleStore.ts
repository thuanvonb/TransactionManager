/** Remembers the last opened file. Handles can only be kept in IndexedDB. */
const DB_NAME = 'transaction-manager';
const STORE = 'handles';
const KEY = 'data-file';

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const transaction = open.result.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      transaction.oncomplete = () => {
        open.result.close();
        resolve(request.result);
      };
      transaction.onabort = () => {
        open.result.close();
        reject(transaction.error);
      };
    };
  });
}

export const rememberHandle = (handle: FileSystemFileHandle) =>
  run('readwrite', (store) => store.put(handle, KEY));

export const recallHandle = () =>
  run<FileSystemFileHandle | undefined>('readonly', (store) => store.get(KEY));
