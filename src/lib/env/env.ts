import { z } from 'zod';

/** Installed by `npm run assets:landing` (see scripts/fetch-landing-assets.mjs). */
const DEFAULT_RECITATION_URL = '/audio/al-baqarah-121-abdul-basit-murattal.mp3';
const DEFAULT_MUSHAF_PAGES_URL = '/mushaf/pages/{page}.webp';

const assetUrl = z
  .string()
  .trim()
  .refine((value) => value === '' || value.startsWith('/') || /^https:\/\//.test(value), {
    message: 'must be empty, a path on this site, or an https URL',
  });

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
  /**
   * The landing page's recitation of Al-Baqarah 2:121 by Sheikh Abdul Basit Abdus Samad (the
   * ayah's own file, not a cut from a surah). Self-hosted by default; empty turns it off.
   */
  VITE_RECITATION_URL: assetUrl.default(DEFAULT_RECITATION_URL),
  /**
   * Madinah Mushaf page images (KFGQPC, Hafs, 1441 AH) for the landing page's Mushaf;
   * `{page}` becomes the three-digit page number (019). Empty: the Mushaf stays closed.
   */
  VITE_MUSHAF_PAGES_URL: assetUrl
    .refine((value) => value === '' || value.includes('{page}'), {
      message: 'must contain {page}',
    })
    .default(DEFAULT_MUSHAF_PAGES_URL),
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
