let held: Promise<boolean> | null = null;

/** True when this tab is the only editor. The lock lasts until the tab closes. */
export function claimEditorLock(): Promise<boolean> {
  held ??= new Promise((resolve) => {
    void navigator.locks.request('transaction-manager-editor', { ifAvailable: true }, (lock) => {
      resolve(lock !== null);
      if (lock === null) {
        held = null; // Try again next time: the other tab may have closed.
        return undefined;
      }
      return new Promise<never>(() => {});
    });
  });
  return held;
}
