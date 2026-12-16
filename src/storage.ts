import { useSyncExternalStore } from 'react';

/**
 * Writes to the browser's local storage and remembers when a write fails (storage full, blocked, or a
 * private window). The app keeps working when a write fails, but the user is told that recent progress or
 * Admin changes may not be saved, instead of losing them without a sign.
 */
const failing = new Set<string>();
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach(l => l());
}

export function writeStorage(key: string, value: string): boolean {
  let ok = true;
  try {
    localStorage.setItem(key, value);
  } catch {
    ok = false;
  }
  const before = failing.size;
  if (ok) failing.delete(key); else failing.add(key);
  if (failing.size !== before) notify();
  return ok;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** True while at least one write has failed and not yet succeeded. */
export function useStorageProblem(): boolean {
  return useSyncExternalStore(subscribe, () => failing.size > 0, () => false);
}

/** For tests: forget earlier failures. */
export function resetStorageProblems() {
  failing.clear();
  notify();
}
