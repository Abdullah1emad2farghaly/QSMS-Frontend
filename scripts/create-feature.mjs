#!/usr/bin/env node
/**
 * Scaffolds a feature module with the standard structure.
 *
 *   npm run feature:create -- <feature-name>
 *
 * Creates empty folders and the two public entry points (index.ts, routes.ts).
 * It writes no business code. Register the routes in src/app/router/route-config.ts afterwards.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FEATURES_DIR = process.env.QSMS_FEATURES_DIR
  ? resolve(process.env.QSMS_FEATURES_DIR)
  : join(ROOT, 'src', 'features');

const FOLDERS = [
  'api',
  'components',
  'hooks',
  'pages',
  'schemas',
  'services',
  'stores',
  'types',
  'utils',
  'constants',
];

const KEBAB_CASE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

function toCamelCase(value) {
  return value.replace(/-([a-z0-9])/g, (_, char) => char.toUpperCase());
}

function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}

const name = process.argv[2];

if (!name)
  fail('Usage: npm run feature:create -- <feature-name>   (kebab-case, e.g. "attendance")');
if (!KEBAB_CASE.test(name))
  fail(`"${name}" is not kebab-case (e.g. "attendance", "student-groups").`);

const featureDir = join(FEATURES_DIR, name);
if (existsSync(featureDir))
  fail(`Feature "${name}" already exists at ${relative(ROOT, featureDir)}.`);

for (const folder of FOLDERS) {
  const dir = join(featureDir, folder);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '.gitkeep'), '');
}

const camel = toCamelCase(name);

writeFileSync(
  join(featureDir, 'index.ts'),
  `/**
 * Public API of the "${name}" feature.
 *
 * Export ONLY what other features may use (components, hooks, types).
 * Everything not exported here is private to the feature.
 * Do not export routes or pages from here: routes.ts is the router's entry point.
 */
export {};
`,
);

writeFileSync(
  join(featureDir, 'routes.ts'),
  `import type { RouteObject } from 'react-router';

// import { lazyRoute } from '@/lib/router';

/**
 * Routes of the "${name}" feature, consumed only by src/app/router/route-config.ts.
 * Every page is lazy-loaded so the feature ships as its own chunk.
 *
 * @example
 *   { path: '${name}', lazy: lazyRoute(() => import('./pages/${camel[0].toUpperCase()}${camel.slice(1)}Page')) }
 */
export const routes: RouteObject[] = [];
`,
);

console.log(`✔ Created ${relative(ROOT, featureDir)}/`);
console.log('\nNext steps:');
console.log(`  1. Add pages under ${relative(ROOT, featureDir)}/pages and list them in routes.ts`);
console.log(
  `  2. Register in src/app/router/route-config.ts:\n       import { routes as ${camel}Routes } from '@/features/${name}/routes';\n       featureRoutes = [...${camel}Routes]`,
);
console.log(
  `  3. Optional: add translations in src/locales/{en,ar}/${name}.json and register the namespace`,
);
