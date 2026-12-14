/// <reference types="vite/client" />

/**
 * Raw environment variables as provided by Vite (always strings).
 * Never read these directly in application code: use `env` from `@/lib/env`,
 * which validates and converts them.
 */
interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_API_TIMEOUT_MS?: string;
  readonly VITE_DEFAULT_LANGUAGE?: string;
  readonly VITE_ENABLE_QUERY_DEVTOOLS?: string;
  readonly VITE_REALTIME_ENABLED?: string;
  readonly VITE_SOCKET_IO_PATH?: string;
  readonly VITE_RECITATION_URL?: string;
  readonly VITE_MUSHAF_PAGES_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
