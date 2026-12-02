import { describe, expect, it } from 'vitest';

import { parseEnv } from './env';

describe('parseEnv', () => {
  it('applies defaults and converts types', () => {
    const result = parseEnv({ VITE_API_BASE_URL: '/api' });

    expect(result).toEqual({
      VITE_APP_NAME: 'QSMS',
      VITE_API_BASE_URL: '/api',
      VITE_API_TIMEOUT_MS: 15_000,
      VITE_DEFAULT_LANGUAGE: 'en',
      VITE_ENABLE_QUERY_DEVTOOLS: false,
    });
  });

  it('parses provided string values', () => {
    const result = parseEnv({
      VITE_API_BASE_URL: 'https://example.test/api',
      VITE_API_TIMEOUT_MS: '5000',
      VITE_DEFAULT_LANGUAGE: 'ar',
      VITE_ENABLE_QUERY_DEVTOOLS: 'true',
    });

    expect(result.VITE_API_TIMEOUT_MS).toBe(5000);
    expect(result.VITE_DEFAULT_LANGUAGE).toBe('ar');
    expect(result.VITE_ENABLE_QUERY_DEVTOOLS).toBe(true);
  });

  it('reports every invalid variable in one error', () => {
    expect(() => parseEnv({ VITE_DEFAULT_LANGUAGE: 'fr' })).toThrowError(
      /VITE_API_BASE_URL[\s\S]*VITE_DEFAULT_LANGUAGE/,
    );
  });
});
