/**
 * Browser storage keys, namespaced to avoid collisions with other apps on the same origin.
 *
 * `THEME` and `LANGUAGE` are also read by the pre-paint script in `index.html`;
 * keep both places in sync when renaming.
 */
export const STORAGE_KEYS = {
  THEME: 'qsms.theme',
  LANGUAGE: 'qsms.language',
  /** The signed-in session (tokens + role/entity context). See features/auth/services/token-storage.ts. */
  AUTH_SESSION: 'qsms.auth.session',
  /** App shell preferences (sidebar collapsed). */
  SHELL: 'qsms.shell',
  /** Mushaf reader preferences (text size) and the last place read on this browser. */
  MUSHAF: 'qsms.mushaf',
  /** Which account turned on Web Push in this browser (see features/notifications/services/web-push.ts). */
  PUSH: 'qsms.push',
} as const;

export type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];
