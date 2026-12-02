import { env } from '@/lib/env';

/** Application-level configuration composed from the validated environment. */
export const appConfig = {
  name: env.VITE_APP_NAME,
  defaultLanguage: env.VITE_DEFAULT_LANGUAGE,
  /** Devtools are never enabled in production builds, whatever the flag says. */
  enableQueryDevtools: env.IS_DEV && env.VITE_ENABLE_QUERY_DEVTOOLS,
} as const;
