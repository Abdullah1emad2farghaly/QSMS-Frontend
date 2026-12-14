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
      VITE_REALTIME_ENABLED: true,
      VITE_SOCKET_IO_PATH: '/socket.io',
      VITE_RECITATION_URL: '/audio/al-baqarah-121-abdul-basit-murattal.mp3',
      VITE_MUSHAF_PAGES_URL: '/mushaf/pages/{page}.webp',
    });
  });

  it('parses provided string values', () => {
    const result = parseEnv({
      VITE_API_BASE_URL: 'https://example.test/api',
      VITE_API_TIMEOUT_MS: '5000',
      VITE_DEFAULT_LANGUAGE: 'ar',
      VITE_ENABLE_QUERY_DEVTOOLS: 'true',
      VITE_REALTIME_ENABLED: 'false',
      VITE_SOCKET_IO_PATH: '/realtime',
    });

    expect(result.VITE_API_TIMEOUT_MS).toBe(5000);
    expect(result.VITE_DEFAULT_LANGUAGE).toBe('ar');
    expect(result.VITE_ENABLE_QUERY_DEVTOOLS).toBe(true);
    expect(result.VITE_REALTIME_ENABLED).toBe(false);
    expect(result.VITE_SOCKET_IO_PATH).toBe('/realtime');
  });

  it('accepts an empty recitation URL (off) and refuses a plain-http one', () => {
    expect(
      parseEnv({ VITE_API_BASE_URL: '/api', VITE_RECITATION_URL: '' }).VITE_RECITATION_URL,
    ).toBe('');
    expect(() =>
      parseEnv({ VITE_API_BASE_URL: '/api', VITE_RECITATION_URL: 'http://example.test/a.mp3' }),
    ).toThrowError(/VITE_RECITATION_URL/);
  });

  it('needs {page} in the Mushaf pages URL, or nothing', () => {
    expect(
      parseEnv({ VITE_API_BASE_URL: '/api', VITE_MUSHAF_PAGES_URL: '' }).VITE_MUSHAF_PAGES_URL,
    ).toBe('');
    expect(() =>
      parseEnv({ VITE_API_BASE_URL: '/api', VITE_MUSHAF_PAGES_URL: '/mushaf/page.webp' }),
    ).toThrowError(/VITE_MUSHAF_PAGES_URL/);
  });

  it('reports every invalid variable in one error', () => {
    expect(() => parseEnv({ VITE_DEFAULT_LANGUAGE: 'fr' })).toThrowError(
      /VITE_API_BASE_URL[\s\S]*VITE_DEFAULT_LANGUAGE/,
    );
  });
});
