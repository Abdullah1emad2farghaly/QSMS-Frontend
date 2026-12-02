import { defineConfig, mergeConfig } from 'vitest/config';

import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./tests/setup/vitest.setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'tests/integration/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      clearMocks: true,
      // Integration tests drive whole multi-step flows (e.g. a 3-step registration
      // wizard) through lazy-loaded routes; 5 s is too tight on a cold, busy run.
      testTimeout: 15_000,
      // Safe, non-secret values so modules that read env can be imported in tests.
      env: {
        VITE_APP_NAME: 'QSMS',
        VITE_API_BASE_URL: 'http://localhost/api',
        VITE_DEFAULT_LANGUAGE: 'en',
      },
    },
  }),
);
