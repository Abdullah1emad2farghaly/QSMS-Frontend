// @ts-check
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/*
 * Architectural boundaries (see ARCHITECTURE.md → "Dependency rules").
 * Flat config replaces (not merges) a rule's options per matching block,
 * so each block lists the complete set of patterns it enforces.
 */
const FEATURE_INTERNALS = {
  group: ['@/features/*/*', '!@/features/*/routes'],
  message:
    'Import a feature through its public entry `@/features/<name>` (or `@/features/<name>/routes` from the app router only).',
};
const APP_LAYER = {
  group: ['@/app', '@/app/*'],
  message: '`src/app` composes the application. Nothing may depend on it.',
};
const FEATURES = {
  group: ['@/features', '@/features/*'],
  message: 'Shared code must not depend on features.',
};
const INFRASTRUCTURE = {
  group: [
    'axios',
    '@/lib/axios',
    '@/lib/axios/*',
    '@/services',
    '@/services/*',
    '@tanstack/react-query',
  ],
  message: 'UI primitives stay presentational: no HTTP, services or server state.',
};

/** @param {...{ group: string[]; message: string }} patterns */
const restrictImports = (...patterns) => /** @type {const} */ (['error', { patterns }]);

const SHARED_LAYERS =
  'src/{components,hooks,lib,services,stores,types,utils,constants,locales}/**/*.{ts,tsx}';

export default defineConfig([
  globalIgnores(['dist', 'coverage', 'playwright-report', 'test-results', 'node_modules']),

  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      reactHooks.configs['recommended-latest'],
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      ecmaVersion: 2022,
      globals: globals.browser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { attributes: false } },
      ],
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      eqeqeq: ['error', 'always'],
      'no-restricted-imports': restrictImports(FEATURE_INTERNALS),
    },
  },

  // Features: no reaching into other features, no dependency on the app layer.
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrictImports(FEATURE_INTERNALS, APP_LAYER) },
  },

  // Shared layers: never depend on features or the app layer.
  {
    files: [SHARED_LAYERS],
    rules: { 'no-restricted-imports': restrictImports(FEATURES, APP_LAYER) },
  },

  // UI primitives: additionally free of infrastructure concerns.
  {
    files: ['src/components/ui/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': restrictImports(FEATURES, APP_LAYER, INFRASTRUCTURE) },
  },

  { files: ['src/lib/utils/logger.ts'], rules: { 'no-console': 'off' } },

  // A feature's route table is data (consumed only by the app router), not a component module.
  {
    files: ['src/features/*/routes.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },

  {
    files: ['tests/**/*.{ts,tsx}', 'src/**/*.test.{ts,tsx}', '*.config.ts'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },

  // Test setup may reach feature internals (fixtures, state resets); production code may not.
  {
    files: ['tests/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': 'off' },
  },

  {
    files: ['tests/e2e/**/*.ts', '*.config.ts'],
    languageOptions: { globals: globals.node },
  },

  {
    files: ['**/*.{js,mjs}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },

  // The Web Push service worker runs in the browser's service worker scope, not in Node.
  {
    files: ['public/sw.js'],
    languageOptions: { globals: globals.serviceworker },
  },

  // Must stay last: turns off stylistic rules that conflict with Prettier.
  prettier,
]);
