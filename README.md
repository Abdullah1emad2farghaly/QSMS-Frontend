# QSMS Frontend

The single web application for every QSMS role. It is a React + TypeScript single-page app,
organized as a **feature-based modular monolith**. It supports English and Arabic (LTR and RTL),
light and dark themes, and is built mobile-first.

> **Status:** foundation + the **brand identity** and the public **landing page** at `/` (see
> [BRAND.md](./BRAND.md)) + **Authentication** and **Public creation** (organization registration,
> school submission) + the **app shell with role/entity switching**, the Organization Manager's
> **dashboard**, **schools**, **school requests**, **school and region managers**, **reports**,
> **activity log** and organization profile, and the School Manager's **area and school dashboard**
> (phase 1), **students, parents and teachers** (phase 2), **groups** with their members, weekly
> schedule and sessions (phase 3), **attendance and academic records** (phase 4), **exams**
> (phase 5), **subscriptions, payments and collectors** (phase 6), **reports** (phase 7) and
> **Excel import and the activity log** (phase 8), and the Teacher's **area and teaching
> dashboard** (Teacher phase 1), **groups, students, schedule and sessions** (Teacher phase 2),
> **attendance with GPS check-in** (Teacher phase 3), **memorization** (Teacher phase 4),
> **revision** (Teacher phase 5), **evaluations** (Teacher phase 6), **exams as an examiner**
> (Teacher phase 7), the **Mushaf** reader (Quran phase A) and the Mushaf in memorization and
> revision (Quran phase B), and the Parent's **area and dashboard** (Parent phase 1) and **a child's
> page with their group and weekly schedule** (Parent phase 2), **attendance** (Parent phase 3),
> **memorization and revision** (Parent phase 4), **evaluations** (Parent phase 5), **exams** (Parent
> phase 6) and **reports** (Parent phase 7), and **live notifications (Socket.IO) with Web Push** for every role,
> integrated with the QSMS API v1 (0.77.2). See [ARCHITECTURE.md](./ARCHITECTURE.md) §17–50.

## Technology stack

| Concern           | Technology                                                   |
| ----------------- | ------------------------------------------------------------ |
| Core              | React 19, TypeScript (strict), Vite 7, React Router 7        |
| Styling and UI    | Tailwind CSS v4 (CSS-first), Radix UI, Lucide React          |
| State             | TanStack Query (server state), Zustand (global client state) |
| HTTP              | Axios                                                        |
| Forms             | React Hook Form, Zod                                         |
| Tables and charts | TanStack Table, Recharts                                     |
| i18n              | i18next, react-i18next                                       |
| Testing           | Vitest, React Testing Library, Playwright                    |
| Code quality      | ESLint 9 (flat config, typescript-eslint), Prettier          |

Fonts: IBM Plex Sans and IBM Plex Sans Arabic, self-hosted through `@fontsource`.

Small supporting libraries: `clsx` and `tailwind-merge` (the `cn()` class helper),
`@hookform/resolvers` (connects Zod to React Hook Form), `@tanstack/react-query-devtools`
(development only), and `jsdom` (test environment).

## Requirements

- Node.js **20.19+** or **22.12+** (Vite 7 requirement; `.nvmrc` pins 22)
- npm 10+

## Installation

```bash
npm install
cp .env.example .env.local      # then adjust values
npm run test:e2e:install        # once: downloads the Playwright browser
```

The landing page shows real Madinah Mushaf pages and a recitation by Sheikh Abdul Basit. Install
them once (10 page images and one ayah file, with their sources in `public/mushaf/manifest.json`)
and commit them:

```bash
npm run assets:landing
```

The Mushaf reader uses the King Fahd Complex's Uthmanic Hafs font, which is not on npm: put it in
`public/fonts/` as described in [public/fonts/README.md](./public/fonts/README.md). Without it the
reader falls back to other Arabic fonts.

## Environment configuration

Variables are read from `.env`, `.env.local`, `.env.[mode]` and `.env.[mode].local`
([Vite env files](https://vite.dev/guide/env-and-mode)). Only `VITE_*` variables reach the
browser, and **everything in them is public**, so never put secrets in them.

| Variable                     | Required | Default                                          | Description                                                                                                              |
| ---------------------------- | -------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `VITE_API_BASE_URL`          | yes      | none                                             | API base URL **including `/api/v1`**                                                                                     |
| `VITE_APP_NAME`              | no       | `QSMS`                                           | Application display name                                                                                                 |
| `VITE_API_TIMEOUT_MS`        | no       | `15000`                                          | Request timeout in milliseconds                                                                                          |
| `VITE_DEFAULT_LANGUAGE`      | no       | `en`                                             | Language before the user picks one (`en`/`ar`)                                                                           |
| `VITE_ENABLE_QUERY_DEVTOOLS` | no       | `false`                                          | TanStack Query Devtools (development only)                                                                               |
| `VITE_REALTIME_ENABLED`      | no       | `true`                                           | Live notifications over Socket.IO                                                                                        |
| `VITE_SOCKET_IO_PATH`        | no       | `/socket.io`                                     | Socket.IO path on the API's origin                                                                                       |
| `VITE_RECITATION_URL`        | no       | `/audio/al-baqarah-121-abdul-basit-murattal.mp3` | Landing page recitation (Abdul Basit, 2:121); a path or an https URL; empty turns it off (ARCHITECTURE §53 on licensing) |
| `VITE_MUSHAF_PAGES_URL`      | no       | `/mushaf/pages/{page}.webp`                      | Madinah Mushaf page images for the landing page; `{page}` → `019`; empty keeps the Mushaf closed                         |

Variables are validated at startup by `src/lib/env/env.ts`. A missing or invalid value
fails fast with one error that lists every problem. Application code reads
configuration only through `import { env } from '@/lib/env'`.

## Commands

| Command                            | Purpose                                                |
| ---------------------------------- | ------------------------------------------------------ |
| `npm run dev`                      | Start the dev server on <http://localhost:5173>        |
| `npm run build`                    | Type-check, then build for production into `dist/`     |
| `npm run preview`                  | Serve the production build on <http://localhost:4173>  |
| `npm run typecheck`                | TypeScript project-wide type check (`tsc -b`)          |
| `npm run lint`                     | ESLint, including architecture boundary rules          |
| `npm run lint:fix`                 | ESLint with auto-fix                                   |
| `npm run format`                   | Format every file with Prettier                        |
| `npm run format:check`             | Verify formatting (CI)                                 |
| `npm run test`                     | Unit and integration tests (Vitest, single run)        |
| `npm run test:watch`               | Vitest in watch mode                                   |
| `npm run test:e2e`                 | Playwright end-to-end tests against a production build |
| `npm run feature:create -- <name>` | Scaffold a new feature module                          |
| `npm run assets:landing`           | Install the landing page's Mushaf pages and recitation |
| `npm run validate`                 | typecheck, lint, format check, tests, build (CI gate)  |

## Windows note

If Windows Application Control (Smart App Control / WDAC) blocks native modules, `package.json`
overrides Rollup with its WebAssembly build (`@rollup/wasm-node`). If the next error names another
`.node`/`.exe` file (esbuild, Tailwind's oxide, lightningcss), the policy blocks native binaries in
general: ask IT for an exception for the project folder or develop in WSL2.

## Project layout (short)

```text
src/
  app/          composition: providers, router, layouts, app config
  features/     one folder per business module: landing, auth, reference-data, public-creation,
                organizations, schools, region-managers, reports, activity-log, students, parents,
                teachers, groups, quran, academics, exams, billing, school-reports, excel-import,
                school-activity, teacher-workspace, parent-portal, notifications
  components/   shared UI: ui/ (primitives), shared/, feedback/
  lib/          infrastructure: axios, query, env, i18n, theme, forms, router, utils
  hooks/ stores/ services/ types/ utils/ constants/   shared, cross-feature code only
  locales/      en/ and ar/ translation resources
  styles/       Tailwind v4 entry point and theme tokens
tests/          setup/, integration/ (Vitest), e2e/ (Playwright)
```

The full structure, the rules and the conventions are in **[ARCHITECTURE.md](./ARCHITECTURE.md)**.
