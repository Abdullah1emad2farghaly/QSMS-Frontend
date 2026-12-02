import type { StorageKey } from '@/constants/storage-keys';

/**
 * `localStorage` wrapper that never throws. Storage can be unavailable
 * (private browsing, disabled cookies, quota exceeded); the app must keep working.
 */
export const safeStorage = {
  get(key: StorageKey): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },

  set(key: StorageKey, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore: persistence is a convenience, not a requirement.
    }
  },

  remove(key: StorageKey): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore.
    }
  },
};
