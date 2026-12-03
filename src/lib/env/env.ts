import { z } from 'zod';

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

/**
 * Schema for every `VITE_*` variable the app understands.
 * Add new variables here, to `src/types/vite-env.d.ts` and to `.env.example`.
 */
export const envSchema = z.object({
  VITE_APP_NAME: z.string().min(1).default('QSMS'),
  VITE_API_BASE_URL: z.string().min(1, 'VITE_API_BASE_URL is required (see .env.example)'),
  VITE_API_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  VITE_DEFAULT_LANGUAGE: z.enum(['en', 'ar']).default('en'),
  VITE_ENABLE_QUERY_DEVTOOLS: booleanString.default(false),
  /** Live notifications over Socket.IO (the API's origin). `false` leaves polling and Web Push. */
  VITE_REALTIME_ENABLED: booleanString.default(true),
  /** The Socket.IO path on the API's origin (the server's `SOCKET_IO_PATH`). */
  VITE_SOCKET_IO_PATH: z.string().startsWith('/').default('/socket.io'),
});

export type ParsedEnv = z.infer<typeof envSchema>;

/** Validates raw variables and throws one readable error listing every problem. */
export function parseEnv(source: Record<string, unknown>): ParsedEnv {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.map(String).join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  return result.data;
}

/** Validated, typed environment. The single entry point for configuration values. */
export const env = Object.freeze({
  ...parseEnv(import.meta.env),
  MODE: import.meta.env.MODE,
  IS_DEV: import.meta.env.DEV,
  IS_PROD: import.meta.env.PROD,
});

export type Env = typeof env;
