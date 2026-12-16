# QSMS Frontend Architecture

This document describes how the codebase is organized and the rules that keep it that way.
Where a rule is enforced by tooling, the tool is named.

## 1. Architecture pattern

**Feature-based modular monolith.** QSMS is one deployable application for every role. Inside it,
business capabilities (auth, schools, students, attendance, …) are isolated **feature modules**
that own their UI, logic and data access. They sit on a shared, business-agnostic foundation.

- **One app for all roles.** Roles are expressed through routing, layouts and (later) permissions.
  Roles never get separate apps or duplicated features.
- **Features are organized by business responsibility**, not by role or technical layer.
  A feature used by several roles is written once and reused.
- **Dependencies flow in one direction:** `app → features → shared`.

```text
          ┌──────────────────────────────┐
          │  src/app  (composition)      │  providers, router, layouts, config
          └──────────────┬───────────────┘
                         │ registers routes, composes
          ┌──────────────▼───────────────┐
          │  src/features/<name>         │  business modules
          │  (talk to each other only    │
          │   through index.ts)          │
          └──────────────┬───────────────┘
                         │ uses
          ┌──────────────▼───────────────┐
          │  shared layer                │  components, hooks, lib, services,
          │  (knows nothing about        │  stores, types, utils, constants,
          │   features or app)           │  locales, styles
          └──────────────────────────────┘
```

## 2. Folder structure

```text
qsms-frontend/
├── public/                     static files served as-is (favicon)
├── scripts/
│   └── create-feature.mjs      feature scaffolding (npm run feature:create)
├── tests/
│   ├── e2e/                    Playwright specs (*.spec.ts)
│   ├── integration/            Vitest tests across modules (*.test.tsx)
│   └── setup/                  vitest.setup.ts, test-utils.tsx
├── src/
│   ├── app/
│   │   ├── providers/          AppProviders, QueryProvider, ThemeProvider, I18nProvider
│   │   ├── router/             index.tsx, routes.ts, route-config.ts, RouteErrorBoundary.tsx
│   │   ├── layouts/            RootLayout (future: public layout, app shell)
│   │   ├── pages/              app-level pages: HomeRedirect, NotFoundPage
│   │   ├── config/             app.config.ts
│   │   └── App.tsx
│   ├── assets/{images,icons,fonts}/
│   ├── components/
│   │   ├── ui/                 primitives: Button, inputs, FormField, Alert, Stepper, Combobox…
│   │   ├── shared/             app-level components reused across features
│   │   └── feedback/           PageLoader, ErrorState
│   ├── features/
│   │   ├── auth/               sign-in, session lifecycle, role/entity context, devices, passwords
│   │   ├── reference-data/     public lookups: administrative geography, organization lookup
│   │   └── public-creation/    organization registration, school submission
│   ├── hooks/                  useLanguage, useTheme
│   ├── lib/
│   │   ├── api/                Swagger envelopes, pagination, error messages
│   │   ├── axios/              HTTP client, interceptors, HttpError, auth bridge
│   │   ├── query/              QueryClient factory, defaults, query-key factory
│   │   ├── env/                validated environment access
│   │   ├── i18n/               i18next instance, language config, document sync
│   │   ├── theme/              theme types, resolution, document application
│   │   ├── forms/              Zod resolver re-export, Zod message localization
│   │   ├── router/             lazyRoute helper (usable by features)
│   │   └── utils/              cn(), logger
│   ├── locales/{en,ar}/        <namespace>.json translation resources + index.ts
│   ├── services/               shared application services (empty for now)
│   ├── stores/                 global Zustand stores (theme.store.ts)
│   ├── styles/                 globals.css (Tailwind entry), theme.css (tokens)
│   ├── types/                  vite-env.d.ts, i18next.d.ts
│   ├── utils/                  storage.ts
│   ├── constants/              storage-keys.ts
│   └── main.tsx
├── index.html                  includes the pre-paint theme/direction script
├── .env.example  .editorconfig  .gitignore  .nvmrc  .prettierignore
├── eslint.config.js  prettier.config.js
├── tsconfig.json  tsconfig.app.json  tsconfig.node.json
├── vite.config.ts  vitest.config.ts  playwright.config.ts
├── package.json
├── README.md
└── ARCHITECTURE.md
```

Additions to the baseline structure, and why:

| Addition                                   | Reason                                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `src/app/pages/`                           | App-level pages that belong to no feature (404, temporary placeholder)                               |
| `src/app/router/RouteErrorBoundary.tsx`    | Router error handling                                                                                |
| `src/lib/{env,i18n,theme,forms,router}/`   | Infrastructure for each concern. It is in `lib` so features can use it without importing `app`       |
| `tsconfig.app.json`, `tsconfig.node.json`  | Browser code and Node tooling need different `lib`/`types`. The root `tsconfig.json` references both |
| `vitest.config.ts`, `playwright.config.ts` | Test runner configuration                                                                            |
| `index.html`                               | Vite entry document                                                                                  |
| `scripts/create-feature.mjs`               | Creates new features in the standard structure                                                       |
| `features/<name>/routes.ts`                | Second public entry point of a feature, used only by the router (see §4)                             |

## 3. Directory responsibilities

| Directory                        | Owns                                                                        | Must not contain                                |
| -------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------- |
| `app/`                           | Bootstrapping: providers, router, layouts, app config, feature registration | Business logic; anything other code imports     |
| `features/<name>/`               | Everything for one business capability                                      | Imports of other features' internals            |
| `components/ui/`                 | Presentational primitives (Tailwind + Radix)                                | HTTP, services, server state, business rules    |
| `components/shared/`             | App-level composites used by 2+ features                                    | Feature-specific business logic                 |
| `components/feedback/`           | Loading, error and empty states                                             | Data fetching                                   |
| `lib/`                           | Configuration and wrappers for third-party libraries                        | Business logic, React screens                   |
| `services/`                      | Truly shared, business-agnostic services                                    | Feature-specific logic (put it in the feature)  |
| `stores/`                        | Global client state (theme today; later e.g. sidebar state)                 | Server data, feature-specific state             |
| `hooks/`                         | Hooks that several features use                                             | Feature-specific hooks                          |
| `types/`, `utils/`, `constants/` | Definitions that are genuinely shared                                       | Feature-specific definitions, catch-all modules |
| `locales/`                       | Translation JSON per language and namespace                                 | Code other than the resource index              |
| `styles/`                        | Tailwind entry, theme tokens, base layer                                    | Component styles (use utilities in JSX)         |

**Rule of thumb:** code starts inside the feature that needs it. Move it to the shared layer only
when a second feature needs it, and remove anything feature-specific when you move it.

## 4. Feature module conventions

```text
src/features/<feature-name>/       kebab-case, named after the business capability
├── api/          HTTP calls with http.get/post/… from @/lib/axios (thin, typed)
├── components/   feature UI components
├── hooks/        hooks, including TanStack Query hooks (useThings, useCreateThing)
├── pages/        route-level components, default export, lazy-loaded
├── schemas/      Zod schemas (forms, payload validation) + inferred types
├── services/     feature business logic that is not React and not HTTP
├── stores/       feature-local Zustand stores (only if really needed)
├── types/        feature types
├── utils/        feature helpers
├── constants/    feature constants, route paths, query keys
├── routes.ts     RouteObject[] for this feature (router-only entry point)
└── index.ts      public API for other features
```

**Data flow inside a feature:** `pages → components → hooks (TanStack Query) → api → @/lib/axios`.
Components never call Axios directly.

**Two public entry points:**

- `index.ts` holds what other features may use. It is kept small and deliberate.
- `routes.ts` holds route objects. Only `src/app/router/route-config.ts` imports it. It is
  separate so that registering routes never pulls a feature's components into the main bundle.

Tests sit next to the code they test (`thing.utils.test.ts`). Translations for a feature go in
`src/locales/{en,ar}/<feature-name>.json`.

## 5. Dependency rules

1. `app` composes the application and registers features. **Nothing imports from `app`.**
2. Features may depend on the shared layer (`components`, `hooks`, `lib`, `services`, `stores`,
   `types`, `utils`, `constants`, `locales`).
3. Features must not import another feature's internals: `@/features/x/components/…` is forbidden.
4. Cross-feature use goes through the public `@/features/x` (index.ts) only.
5. Shared code must not import features and must not contain feature business logic.
6. `components/ui` must not touch infrastructure (Axios, services, TanStack Query).
7. No circular dependencies. Following rules 1 to 6 makes cycles between layers impossible.
   Inside a module, keep imports one-way (for example `api` never imports `hooks`).
8. No duplicated functionality. Check `lib/` and the shared layer before writing a helper.
9. No giant shared utility modules. Use one focused file per concern (`storage.ts`, `cn.ts`),
   never `utils/index.ts` catch-alls.
10. Import style: use `@/…` across module boundaries and relative `./…` inside a module
    (inside a feature, or inside one `lib/<x>` folder).

**Enforcement (ESLint `no-restricted-imports`, `eslint.config.js`):**

| Files                  | Forbidden imports                                                         |
| ---------------------- | ------------------------------------------------------------------------- |
| all `src/**`           | `@/features/*/*` except `@/features/*/routes`                             |
| `src/features/**`      | the above + `@/app/**`                                                    |
| shared layers          | `@/features/**`, `@/app/**`                                               |
| `src/components/ui/**` | the above + `axios`, `@/lib/axios`, `@/services`, `@tanstack/react-query` |

Relative imports that cross feature folders (`../../other-feature/…`) are not caught by the
linter and are forbidden by convention. Use `@/` across modules.

## 6. Routing architecture

React Router 7 in data mode (`createBrowserRouter`).

- `routes.ts` holds app-level path constants (`ROUTES`). Feature paths live in the feature.
  Build URLs with `generatePath`.
- `route-config.ts` holds the route tree and the **feature registry** (`featureRoutes`). It is the
  only file that changes to register a feature.
- `index.tsx` creates the router and exports `<AppRouter />`.
- **Lazy loading:** every page is a separate chunk via `lazy: lazyRoute(() => import('./pages/XPage'))`.
  Page modules use a default export. `HydrateFallback` shows `PageLoader` while the first route loads.
- **Error handling:** the root route's `ErrorBoundary` (`RouteErrorBoundary`) catches render and
  loader errors, including failed chunk downloads after a deployment, and offers a reload.
  404 responses render `NotFoundPage`. Unknown paths hit the `*` route.
- **Session gate:** every feature route renders inside `AuthBootstrap` (a pathless layout route),
  which restores the stored session once before any guard decides where the user may go.
- **Guards** (from the auth feature, used as layout routes):
  `GuestOnlyRoute` (sign-in, recovery: a signed-in user moves on), and
  `RequireAuth allow={[…steps]}` (signed-out users go to `/login?redirect=…`; signed-in users who
  still owe a step are sent to it). See §17.
- **Future integration:** the authenticated application shell becomes a pathless layout route in
  `route-config.ts` wrapping the business feature routes, under `RequireAuth allow={['ready']}`.

## 7. State management strategy

| State kind                                                | Tool                           | Where                     |
| --------------------------------------------------------- | ------------------------------ | ------------------------- |
| Server data (anything fetched or mutated)                 | **TanStack Query**             | feature `hooks/` + `api/` |
| Global client/UI state (theme, sidebar)                   | **Zustand**                    | `src/stores/`             |
| Feature client state shared across a feature's components | **Zustand**                    | `features/<name>/stores/` |
| Form state                                                | **React Hook Form**            | the form component        |
| URL state (filters, page, tab)                            | **React Router** search params | the page                  |
| Local component state                                     | `useState` / `useReducer`      | the component             |

**Use Zustand only for client-owned state.** Never copy server data into a Zustand store. That
creates two sources of truth and stale data. If the value comes from the backend, it belongs in
TanStack Query. If it is shareable via URL, keep it in the URL.

**Zustand conventions** (see `stores/theme.store.ts`):

- One store per concern, file `<name>.store.ts`, hook `use<Name>Store`.
- `create<State>()(devtools(persist(…)))`. Add `persist` only when the state must survive reloads,
  and use `partialize` to store only durable fields. `devtools` is enabled in development only.
- Name actions `<store>/<action>` for Redux DevTools.
- Consumers subscribe with selectors (`useThemeStore((s) => s.preference)`), never the whole store.
- Expose a friendly hook in `hooks/` when consumers need derived behavior (`useTheme`).

**TanStack Query conventions** (`src/lib/query`):

- Defaults: `staleTime` 60 s, `gcTime` 5 min, no refetch on window focus, refetch on reconnect,
  mutations never retried. Queries retry up to 2 times for network/5xx/408/429 and never for other 4xx.
- `STALE_TIME` presets (`none`, `short`, `default`, `long`, `static`) choose freshness per query.
- **Query keys** come from `createQueryKeys('<scope>')`, defined once per feature in
  `constants/query-keys.ts`. The hierarchy (`all → lists → list(params)`, `all → details → detail(id)`)
  makes invalidation precise.
- `QueryCache`/`MutationCache` log failures centrally. UI handles errors per query.

## 8. HTTP client infrastructure

`src/lib/axios` holds generic HTTP only: no endpoints, no token storage, no feature types.
`src/lib/api` adds the platform-wide contract documented in Swagger (success/error envelopes,
pagination) on top of it.

- `createHttpClient()` sets `baseURL` and `timeout` from env and `Accept: application/json`.
  `httpClient` is the shared instance.
- `http.get/post/put/patch/delete<T>()` are typed helpers that return `response.data`.
- **Request interceptor:** sets `Accept-Language` from `<html lang>` (the API localizes messages
  and geography names from it), an `X-Request-Id` for tracing, and `Authorization: Bearer` from
  the registered auth bridge (skipped for requests with `skipAuth: true`).
- **Response interceptor:** normalizes every failure into **`HttpError`**
  (`kind`, `status`, plus the API's stable `code`, localized `serverMessage`, `fieldErrors`,
  `details`, `requestId`, `retryAfterSeconds`). On `401 ACCESS_TOKEN_EXPIRED/INVALID` it asks the
  bridge for a new token and retries the request once; other session failures (`401` after retry,
  `403 ACCOUNT_INACTIVE`, `403 PASSWORD_CHANGE_REQUIRED`) are reported to the bridge.
- **Auth bridge (`lib/axios/auth-bridge.ts`):** lib cannot import features, so the auth feature
  registers `{ getAccessToken, recoverFromUnauthorized, handleAuthFailure }` at startup
  (`initAuth()` in `App.tsx`). The client stays testable without any auth.
- **Envelope helpers (`lib/api`):** `api.get/getPage/post/postNoContent/deleteNoContent` unwrap
  `data` (and `meta` for pages); `fetchAllPages()` loads short paginated reference lists.
- **Error messages:** `getErrorMessage(error)` returns, in order: our wording for codes the UI
  explains (`common:errors.codes.<CODE>`), the API's localized message, then a message per failure
  kind (offline, timeout, rate-limited with seconds, server). Field errors go onto form fields with
  `applyServerFieldErrors()` (`lib/forms`), including business codes mapped to a field.

## 9. Internationalization architecture

- **Languages:** `en` (LTR, fallback) and `ar` (RTL). Configuration is in `src/lib/i18n/config.ts`.
- **Resources:** `src/locales/<lang>/<namespace>.json`, bundled statically and registered in
  `src/locales/index.ts`. `common` is the shared namespace. Features add their own namespace
  named after the feature. English is the source of truth: `satisfies typeof enCommon` fails the
  build if Arabic is missing a key.
- **Type-safe keys:** `src/types/i18next.d.ts` types `t()` against the English resources.
- **Initial language:** the saved choice (`localStorage['qsms.language']`), then `VITE_DEFAULT_LANGUAGE`.
- **Switching:** `useLanguage().setLanguage(lang)` calls `changeLanguage()`, which changes the
  language and saves it.
- **Synchronization (`I18nProvider`):** on every change, before paint, it sets `<html lang>` and
  `<html dir>`, updates Radix `Direction.Provider` (so Radix components flip correctly), and
  localizes Zod's built-in messages (`applyZodLocale`).
- **No flash:** an inline script in `index.html` applies the saved `lang`/`dir` before React loads.
- Number, date and currency formatting should use `Intl.*` with the active language.

## 10. Theme architecture

- **Preferences:** `light`, `dark`, `system` (default). Stored in the Zustand `useThemeStore` and
  persisted to `localStorage['qsms.theme']`. Only the preference is saved.
- **Resolution (`ThemeProvider`):** resolves `system` with `prefers-color-scheme`, follows OS
  changes live, and applies the result to `<html>` as the `dark` class, `data-theme` and
  `color-scheme`. The resolved value is also exposed as `useTheme().resolvedTheme`.
- **Tokens:** `src/styles/theme.css` defines semantic CSS variables (`--background`, `--primary`,
  `--muted-foreground`, …) on `:root` (light) and `.dark`. It maps them to Tailwind with
  `@theme inline`.
- **No flash:** the same inline script in `index.html` applies the saved theme before first paint.
- The full palette, typography scale and component tokens belong to the Design System phase.

## 11. Tailwind CSS v4 conventions

- **Setup:** the official `@tailwindcss/vite` plugin and CSS-first configuration. `globals.css`
  starts with `@import 'tailwindcss'`. **There is no `tailwind.config.js`.** Tokens go in `@theme`.
- **Dark mode:** `@custom-variant dark (&:where(.dark, .dark *))`, driven by the class.
  Semantic tokens already switch with the theme, so `dark:` is only needed for exceptions.
- **Use semantic tokens** (`bg-surface`, `text-muted-foreground`, `border-border`), never raw
  palette colors (`bg-indigo-600`) in components.
- **RTL/LTR: use logical utilities.** `ms-*`/`me-*` instead of `ml-*`/`mr-*`; `ps-*`/`pe-*`;
  `start-*`/`end-*` instead of `left-*`/`right-*`; `text-start`/`text-end`; `rounded-s-*`/`rounded-e-*`;
  `border-s`/`border-e`. Use `rtl:`/`ltr:` variants only for true exceptions (for example
  `rtl:rotate-180` on directional icons).
- **Mobile-first:** unprefixed utilities target mobile. Add `sm: md: lg: xl:` upward.
  Use `min-h-dvh` rather than `h-screen`.
- **Class composition:** `cn()` from `@/lib/utils/cn` (clsx + tailwind-merge). The Prettier plugin
  sorts classes, including inside `cn()`/`clsx()`.
- **No parallel styling systems:** no CSS Modules, styled-components or Emotion. Custom CSS is
  limited to tokens and the base layer.
- **Fonts:** `--font-sans` switches to an Arabic-optimized stack under `:lang(ar)`. Self-hosted
  font files go in `src/assets/fonts/` (Design System phase).

## 12. Forms

React Hook Form handles form state and Zod handles validation:

```ts
// features/<name>/schemas/thing.schema.ts
export const thingSchema = z.object({ title: z.string().min(1) });
export type ThingFormValues = z.infer<typeof thingSchema>;

// features/<name>/components/ThingForm.tsx
import { zodResolver } from '@/lib/forms';
const form = useForm({ resolver: zodResolver(thingSchema), defaultValues: { title: '' } });
```

- One schema per form in the feature's `schemas/`. Types are inferred, never duplicated.
- Zod's built-in messages follow the UI language automatically. Custom messages should be
  translation keys that the UI resolves with `t()`.

## 13. Testing strategy

| Level       | Tool                           | Location                       | Scope                                      |
| ----------- | ------------------------------ | ------------------------------ | ------------------------------------------ |
| Unit        | Vitest                         | next to code: `*.test.ts(x)`   | pure logic, hooks, components in isolation |
| Integration | Vitest + React Testing Library | `tests/integration/*.test.tsx` | modules together (providers, router)       |
| End-to-end  | Playwright                     | `tests/e2e/*.spec.ts`          | real browser against the production build  |

- `tests/setup/vitest.setup.ts` registers jest-dom matchers, cleans the DOM and storage after
  each test, and polyfills `matchMedia`/`scrollTo` for jsdom.
- `tests/setup/test-utils.tsx` provides `renderWithProviders()`, which uses the real
  `AppProviders` with a fresh, no-retry `QueryClient`.
- HTTP is tested with a custom Axios `adapter`. No real network calls in unit or integration tests.
- Playwright runs on a mobile (Pixel 7) and a desktop project. `webServer` builds and serves the app.
- Query by role and accessible name. Use `data-testid` only when no accessible query exists.

## 14. Naming conventions

| Item                     | Convention                          | Example                            |
| ------------------------ | ----------------------------------- | ---------------------------------- |
| Feature folders          | kebab-case                          | `student-groups/`                  |
| React components / pages | PascalCase `.tsx`, named export     | `ErrorState.tsx`                   |
| Route page modules       | PascalCase + `Page`, default export | `NotFoundPage.tsx`                 |
| Hooks                    | camelCase `use*`                    | `useLanguage.ts`                   |
| Zustand stores           | `<name>.store.ts`, `use<Name>Store` | `theme.store.ts`                   |
| Zod schemas              | `<name>.schema.ts`, `<name>Schema`  | `thing.schema.ts`                  |
| Other modules            | kebab-case `.ts`                    | `query-client.ts`, `http-error.ts` |
| Types / interfaces       | PascalCase, no `I` prefix           | `ThemePreference`                  |
| Constants                | `UPPER_SNAKE_CASE`                  | `STORAGE_KEYS`, `ROUTES`           |
| Tests                    | `*.test.ts(x)`; e2e `*.spec.ts`     | `env.test.ts`                      |
| Translation keys         | nested camelCase                    | `feedback.notFoundTitle`           |
| Storage keys             | `qsms.<name>`                       | `qsms.theme`                       |

**Imports:** type-only imports use `import type` / inline `type` (enforced by
`@typescript-eslint/consistent-type-imports` and `verbatimModuleSyntax`). Order imports as
external packages, then `@/…`, then relative, with blank lines between groups.

## 15. Creating and registering a feature

1. **Scaffold:** `npm run feature:create -- attendance`. This creates the standard folders,
   `index.ts` and `routes.ts`.
2. **Build inside the feature:** schemas, then `api/`, then query hooks (keys from
   `createQueryKeys('attendance')` in `constants/`), then components, then pages.
3. **Declare routes** in `features/attendance/routes.ts`:

   ```ts
   export const routes: RouteObject[] = [
     { path: 'attendance', lazy: lazyRoute(() => import('./pages/AttendancePage')) },
   ];
   ```

4. **Register** in `src/app/router/route-config.ts`:

   ```ts
   import { routes as attendanceRoutes } from '@/features/attendance/routes';
   export const featureRoutes: RouteObject[] = [...attendanceRoutes];
   ```

5. **Translations (optional):** add `src/locales/{en,ar}/attendance.json` and register the
   namespace in `src/locales/index.ts`.
6. **Expose** only what other features need from `index.ts`.
7. Run `npm run validate`.

## 16. Configuration reference

- **TypeScript:** `strict` plus `noUncheckedIndexedAccess`, `noImplicitOverride`,
  `noImplicitReturns` (app), `noUnused*`, `verbatimModuleSyntax`, `erasableSyntaxOnly`.
  Alias `@/*` → `src/*` is defined in tsconfig and in `vite.config.ts`.
- **ESLint:** flat config with `typescript-eslint` type-checked rules, React Hooks,
  React Refresh, the boundary rules above, and `eslint-config-prettier` last.
- **Prettier:** single quotes, semicolons, trailing commas, 100 columns, and the Tailwind
  class-sorting plugin.
- **Environment:** `src/lib/env` (Zod-validated). See README.

## 17. Authentication (feature `auth`)

All contracts come from Swagger tags "Authentication" and "Password recovery".

**Tokens and storage.** Login and refresh return a short-lived JWT access token and an opaque,
single-use refresh token (`POST /auth/refresh { refreshToken }` rotates both). There is no cookie
mode and no "current user" endpoint, so the client keeps the session itself:
`services/token-storage.ts` stores `{ tokens, user, roles, role/entity context }` in
`localStorage['qsms.auth.session']`, validated with Zod on read (a corrupt entry is discarded).
Trade-off: storage is readable by script on this origin, so XSS hygiene and a strict CSP at
deployment are required. Logout and every terminal failure clear it.

**Lifecycle (`services/session-manager.ts`, the only writer of `stores/auth.store.ts`):**

| Event                                         | Behaviour                                                                                                                                                                                                             |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App start                                     | `AuthBootstrap` → `bootstrapSession()`: no usable stored session → signed out; otherwise one refresh, which also reloads roles and context. Offline/5xx → keep the stored session.                                    |
| Outgoing request                              | Token expiring within 30 s → refresh first.                                                                                                                                                                           |
| `401 ACCESS_TOKEN_EXPIRED/INVALID`            | Refresh once, retry once.                                                                                                                                                                                             |
| Concurrent refreshes                          | One in-flight promise per tab + Web Locks across tabs; inside the lock the stored pair is re-read and adopted if another tab already rotated it (a reused refresh token revokes the session: `REFRESH_TOKEN_REUSED`). |
| Refresh `409 SESSION_CONCURRENT_MODIFICATION` | Retried once, as Swagger advises.                                                                                                                                                                                     |
| Refresh `401` / `403 ACCOUNT_INACTIVE`        | Session cleared; sign-in shows the reason.                                                                                                                                                                            |
| `403 PASSWORD_CHANGE_REQUIRED`                | `mustChangePassword` set; guards route to the change-password page.                                                                                                                                                   |
| Other tab signs in/out/rotates                | `storage` event mirrors it.                                                                                                                                                                                           |
| Logout / logout-all / revoke current device   | API call (best effort for logout), then local clear and `queryClient.clear()`.                                                                                                                                        |

**The auth flow (`utils/auth-flow.ts → getAuthStep`)**, in the backend's order:
`change-password` (everything else answers 403 until done) → `select-role` (several roles,
`activeRole` null) → `select-entity` (`selectionRequired`, or an entity-bound role with no active
entity) → `ready`. Guards and post-login navigation are derived from this single function.

**Role vs entity.** Two levels, two calls. The role belongs to the session (`switch-role`);
`availableEntities` are those of the ACTIVE role only, so entities are shown after the role is
chosen. One valid entity is selected by the backend (`autoSelected`); several require
`switch-entity`; none blocks the role with an empty state (nothing is invented). Entity names are
resolved from public endpoints only (organization lookup, administrative units); schools have no
public name endpoint, so they show a short reference plus their organization.

**Screens:** `/login`, `/forgot-password` (phone → OTP → new password), `/select-context`,
`/account`, `/account/sessions` (my devices, revoke, sign out everywhere), `/account/change-password`.

## 18. Public creation (features `public-creation` and `reference-data`)

- `POST /organizations` and `POST /schools/submissions` accept an optional token. The forms adapt:
  signed out → name, phone, password (a new account is created); signed in → the account's phone,
  read-only, and no password. A signed-in organization registration refreshes the session
  afterwards so the new `ORGANIZATION_MANAGER` role appears.
- A school submission is **PENDING**: the success screen says no access exists until the
  organization's manager approves it; nothing is granted client-side.
- **Geography:** both requests require `administrativeUnitId` = the last formal administrative
  unit (`nextStep = ENTER_LOCALITY`), so the address picker uses the administrative module
  (`/countries` → `/countries/{id}/administrative-units` → `/administrative-units/{id}/children`…),
  labels each level with the real division type from the API, and shows the free-text locality
  only at the end. The older `/geography/*` endpoints return governorates, which neither request
  accepts, so they are not used.
- `reference-data` owns these public lookups (+ `GET /organizations/lookup`, all pages) because
  both `auth` (entity names) and `public-creation` need them. Geography query keys include the
  language: names are localized by the API.
- Multi-step forms (`WizardFrame`): per-step validation with `trigger()`, data kept across steps,
  a review step, server field errors mapped back to the right step, double submission blocked.

## 19. Design system (current scope)

- **Tokens** (`styles/theme.css`): deep green primary, gold reserved for line work, cool
  green-tinted neutrals; dark mode is a separate palette. Semantic utilities only
  (`bg-surface`, `text-muted-foreground`, `border-border`, `shadow-card`).
- **Type:** IBM Plex Sans + IBM Plex Sans Arabic (one family across scripts, self-hosted via
  Fontsource); Arabic is preferred under `:lang(ar)`.
- **Signature element:** the eight-point-star lattice (`components/shared/GeometricPattern`) in
  the brand panel of `AuthShell`. Nothing else is decorative.
- **Motion:** only for user-triggered changes (popovers, dialog, step transitions);
  `prefers-reduced-motion` disables it.
- **Primitives** (`components/ui`): `Button`, `Input`, `PasswordInput`, `FormField`, `Alert`,
  `Badge`, `Stepper`, `ConfirmDialog`, `Combobox`. **Shared** (`components/shared`): `AuthShell`,
  `BrandMark`, `PreferenceControls`.

### Combobox

One searchable select for every list (`components/ui/Combobox.tsx`), built on Radix Popover:
single or multiple selection; Arabic-aware matching (diacritics, alef/ya/ta-marbuta variants,
hidden `keywords`) with highlighted matches; keyboard support (arrows, Home/End, PageUp/PageDown,
Enter, Escape, type-to-open); loading, error-with-retry, empty and no-results states; clear button;
custom option rendering; incremental rendering (60 options per batch) for long lists; optional
server-side search via `onSearchChange` + `filter="none"`. Accessibility: the search input is a
`combobox` controlling a `listbox` with `aria-activedescendant`; focus stays in the input.

## 20. App shell and active context (Organization Manager, phase 1)

**Shell (`app/layouts/AppShell.tsx`).** Every signed-in business area renders inside it: a sidebar
(collapsible on desktop, remembered in `stores/shell.store.ts`; a drawer from the inline-start
edge below `lg`), a header with breadcrumbs, the context switcher, language/theme controls and
the account menu, and the page in `<main>` (with a skip link). The sidebar lists only the pages of
the ACTIVE role (`app/layouts/navigation.ts`); each later phase adds its items there.

**Routing and guards.** `/org/*` is wrapped by `RequireAuth allow={['ready']}` (password changed,
role and entity chosen), then `RequireRole role="ORGANIZATION_MANAGER" entityKind="ORGANIZATION"`.
A signed-in user with another active role sees an explanation, with a "switch to this role" link
when they hold it. `/` (`HomeRedirect`) sends a ready session to its role's home
(`app/router/role-home.ts`): `/org` for an Organization Manager, `/account` for roles whose area
does not exist yet. Pages declare `handle.crumb` (a translation key) for the breadcrumbs.

**Role and entity switching (`features/auth/components/ContextSwitcher.tsx`).** Two separate
lists, as in the API: the account's roles (`POST /auth/switch-role`) and the active role's
`availableEntities` (`POST /auth/switch-entity`), labelled with `AvailableEntity.name`. Entities of
other roles are only known after switching to that role, which the switcher says. Nothing
changes locally until the backend answers: the confirmed `ActiveRoleResult` replaces the session
context (`applySessionContext`), and in the same tick the user is sent to `/`, which picks the new
home. While that navigation loads, `RequireRole` shows a loader rather than a wrong-role message.

**One active organization.** The only organization id the area may send comes from
`useActiveOrganizationId()`, read from the confirmed session (never from the URL). Query keys
start with that id, and every switch clears the whole query cache, so data of two organizations
can never be on screen together.

**Shared UI added:** `PageContainer`, `PageHeader`, `Dialog`, `Sheet`, `DropdownMenu`,
`Popover`, `Tooltip`, `DataTable` (TanStack Table, server-paged), `Pagination`, `Skeleton`,
`StatusBadge`, `EmptyState`, `Toaster` + `toast` (`stores/toast.store.ts`), and an in-page variant
of `ErrorState`. `DataTable` and `Pagination` have no screen yet; the first list screens will use them.

## 21. Organization dashboard (Organization Manager, phase 2)

`/org` (index route of the area, `pages/OrganizationDashboardPage.tsx`) is the Organization
Manager's home; the profile stays at `/org/organization`. Everything on it is for the session's
ACTIVE organization only, from four endpoints:

| Section                        | Endpoint                                                                 | Fields shown                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Key figures: schools, requests | `GET /organizations/{id}/dashboard`                                      | `schools.total`, `schools.active`, `schoolRequests.pending`                                          |
| Key figures: students, groups  | `GET /organizations/{id}/statistics`                                     | `studentsCount`, `groupsCount` (ACTIVE in ACTIVE schools)                                            |
| Schools by status              | `GET /organizations/{id}/dashboard`                                      | `schools.active/pending/inactive/rejected` (share = count / `total`)                                 |
| School requests                | `GET /schools?filter[status]=PENDING&sort=-createdAt&pageSize=5`         | `name`, `code`, `administrativeUnit.name`, `villageName`, `applicantName`, `createdAt`, `meta.total` |
| Recent activity                | `GET /audit-logs?filter[organizationId]={id}&sort=-timestamp&pageSize=6` | `description` (the API's sentence, 0.84.0; §54), `action` (icon), `timestamp`                        |

**Scoping.** The id comes from `useActiveOrganizationId()` (confirmed session, never the URL).
The two organization endpoints answer 403 for any other id; `/schools` and `/audit-logs` are
scoped server-side to the active entity, and the audit call also names the organization. Query
keys are `['organizations', id, 'dashboard', section]`, and a switch clears the whole cache and
remounts the page, so nothing of the previous organization can stay on screen.

**States.** Each section has its own query (stale time 30 s), skeleton, empty state and error
with a retry; a failed source shows "Not available", never 0. A 403 `ACCESS_DENIED` /
`ORGANIZATION_NOT_FOUND` shows the shared `OrganizationUnavailable` page. The header's Refresh
refetches every dashboard query at once (`useRefreshDashboard`).

**Not yet linked.** School requests and Activity log are listed under "Sections" without
a link until their phases ship (`ShortcutsPanel`); add the route there and in
`app/layouts/navigation.ts`.

## 22. Schools (Organization Manager, phase 3)

`features/schools` owns `/org/schools` (list), `/org/schools/new` (add) and
`/org/schools/:schoolId` (details), registered as children of the area's shell route. The area's
route map stays in `features/organizations/constants/routes.ts` (`ORGANIZATION_ROUTES.SCHOOLS`,
`.school(id)`), so the dashboard links to schools without importing the schools feature.

| Capability                       | Endpoint                                                                                                                                       | UI                                                                                     |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| List, search, filter, sort, page | `GET /schools` (`search`, `filter[status]`, `filter[administrativeUnitId]` + `filter[includeDescendants]=true`, `sort`, `page`, `pageSize=20`) | List page; state in the URL (`q`, `status`, `area`, `sort`, `page`)                    |
| Details                          | `GET /schools/{id}`                                                                                                                            | Details page (location, record)                                                        |
| Add                              | `POST /schools` (`organizationId` = active organization)                                                                                       | Add page; starts PENDING                                                               |
| Deactivate / reactivate          | `POST /schools/{id}/deactivate` · `/reactivate`                                                                                                | ACTIVE → INACTIVE, INACTIVE → ACTIVE, with confirmation                                |
| Change address                   | `PUT /schools/{id}/administrative-unit`                                                                                                        | Dialog; units of the school's country down to the last formal level (not for REJECTED) |
| Current manager, history         | `GET /schools/{id}/manager` · `/manager/history`                                                                                               | Read-only section                                                                      |

**Manager operations** (appoint, end) were added in phase 5 (§24). The API has no
operation to rename a school, change its locality, or delete it, so the UI offers none.

**Scoping.** The organization id comes from the session only (`useActiveOrganizationId`), leads
every key (`['schools', orgId, …]`), and is the `organizationId` of `POST /schools`. The URL holds
only the school id and list filters. The list never uses another organization's page as a
placeholder; a school answered with 403, 404, or with another `organizationId` is shown as
"not available". After a change the API's school replaces the cached details, and the lists and
the dashboard counts of the same organization are refetched.

**Shared pieces.** `LocationFields` gained `showCountry` / `showLocality` and is exported, with
`GpsField` and the address/GPS schemas, from `features/public-creation`; `lib/api` gained `api.put`;
`lib/utils/format-date` gained `formatDate`.

### No sideways scrolling on phones and tablets

Below `lg` nothing scrolls horizontally. `DataTable` renders its rows as stacked cards there (first
column as the card title, the others as labelled values; `hooks/useMediaQuery` with
`COMPACT_LAYOUT_QUERY`) and as a real table from `lg` up, without a scroll wrapper. Long names wrap
(`PageHeader` title, table cells, detail rows), `Pagination` and header actions wrap, and the shell's
`<main>` is `min-w-0`. The e2e helper `tests/e2e/layout.ts` fails a test if the document or ANY inner
scroll container is wider than its box, on the mobile, tablet and desktop projects.

## 23. School requests (Organization Manager, phase 4)

A school request IS a PENDING school (Swagger), so the workflow reuses the schools feature's API,
types, keys and hooks. Pages: `/org/school-requests` (list) and `/org/school-requests/:schoolId`
(review). The dashboard's pending requests open the review page; "View all requests" and the
"School requests" shortcut open the list.

| Operation   | Endpoint                                                                 | Body                                                        | Answer                               | UI                                                         |
| ----------- | ------------------------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------- |
| List        | `GET /schools?filter[status]=PENDING` (+ `search`, area, `sort`, `page`) | —                                                           | page of `School`                     | Status fixed by the page; oldest first by default          |
| Details     | `GET /schools/{id}`                                                      | —                                                           | `School`                             | Request, location                                          |
| Approve     | `POST /schools/{id}/approve`                                             | none                                                        | `SchoolApproval { school, manager }` | Confirmation; the requester (if any) becomes manager       |
| Reject      | `POST /schools/{id}/reject`                                              | `{ reason }` (required, 1–500 after trim)                   | `School` (REJECTED, final)           | Dialog with a validated reason                             |
| Correct GPS | `PATCH /schools/{id}/gps`                                                | `{ gps: { latitude, longitude, accuracyMeters } }` (≤ 20 m) | `School`                             | Device reading only (`GpsField`); the address is untouched |

All three operations are offered only while the school is PENDING (the API answers 422 otherwise:
`SCHOOL_INVALID_STATUS_TRANSITION`, `SCHOOL_GPS_LOCKED`). Buttons are disabled while a request is
in flight, so nothing is sent twice. On success the API's school replaces the cached details, the
lists and dashboard counts of the organization are refetched (and, after an approval, the school's
manager). When a review is refused because the school changed meanwhile, the school and lists are
reloaded, so the page shows its real state. A school answered with 403/404 or with another
`organizationId` is neither shown nor acted on.

**Not offered (no API):** re-opening a rejected request, editing a request's name or locality,
typing coordinates by hand (the API needs a real accuracy, which only a device reading provides).

### Clickable rows

`DataTable` takes `getRowHref`: the whole row (table) or card (phones and tablets) shows a pointer
and opens that address on click; Ctrl/⌘-click or the middle button opens a new tab. Clicks on the
row's own links and buttons, and clicks that end a text selection, are left alone. Each row still
holds a real link to the same page, which keyboard and screen reader users follow. `DataTable`
therefore renders inside the router.

## 24. Managers and assignments (Organization Manager, phase 5)

| Capability               | Endpoint                                                                                                                                     | UI                                                                                |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Candidates               | `GET /organizations/{id}/users?search=` (ACTIVE accounts linked to the organization, by name or phone, not paginated)                        | `OrganizationUserPicker` (organizations feature): server search from 2 characters |
| Appoint a school manager | `PUT /schools/{id}/manager` `{ userId }` (ACTIVE school without a manager)                                                                   | School details → manager section → "Assign manager"                               |
| End a school manager     | `DELETE /schools/{id}/manager`                                                                                                               | "End assignment" with confirmation (the account stays)                            |
| Region managers          | `GET /organizations/{id}/region-managers` (active, by name), `/history`, `POST` `{ userId, administrativeUnitId }`, `DELETE /{assignmentId}` | `/org/region-managers` (`features/region-managers`)                               |

**Rules followed from the contract.** A school has at most one manager: there is no replace,
the current one is ended first (`409 SCHOOL_ALREADY_HAS_MANAGER`). Eligibility is never guessed:
any linked account is offered and the operation answers `SCHOOL_MANAGER_NOT_ELIGIBLE` /
`REGION_MANAGER_NOT_ELIGIBLE`. Region areas are any non-terminal unit of the organization's country
(terminal ones are disabled; the API checks `ADMINISTRATIVE_UNIT_NOT_ASSIGNABLE` and overlaps,
`REGION_ASSIGNMENT_OVERLAP`). Region assignments carry ids only; names come from the users list
and areas from `GET /administrative-units/{id}`; a person not in the list shows "Account not listed".

**Not built:** an organization teachers directory (`GET /teachers/organizations/{id}`): it has no
search and lists teachers only, while appointments accept any linked account through the users
endpoint, which the API documents for this purpose.

## 25. Reports and activity log (Organization Manager, phase 6)

Swagger 0.73.0. Reports of an Organization Manager always cover the **active organization only**;
`administrativeUnitId` narrows (to that unit and every unit below it) and never widens.

| Route                                                   | Endpoint                                    | Paging                                        |
| ------------------------------------------------------- | ------------------------------------------- | --------------------------------------------- |
| `/org/reports`                                          | hub (no call)                               | –                                             |
| `/org/reports/payment`                                  | `GET /reports/payment` (`/csv`, `/xlsx`)    | none: every row, no page params               |
| `/org/reports/attendance`                               | `GET /reports/attendance` (`/csv`, `/xlsx`) | none                                          |
| `/org/reports/memorization` · `revision` · `evaluation` | `GET /reports/{kind}` (`/csv`, `/xlsx`)     | `page`, `pageSize=20`; totals cover every row |
| `/org/reports/student`                                  | `GET /reports/student?studentId=`           | paged sections                                |
| `/org/reports/group`                                    | `GET /reports/group?groupId=`               | paged roster                                  |
| `/org/reports/teacher`                                  | `GET /reports/teacher?teacherId=`           | paged groups                                  |
| `/org/activity-log` (`?record={id}` opens an entry)     | `GET /audit-logs`, `GET /audit-logs/{id}`   | `page`, `pageSize=20`                         |

**Filters (`features/reports/utils/report-query.ts`).** `period` = `THIS_MONTH | LAST_MONTH |
ACROSS_TIME | CUSTOM`; `startDate`/`endDate` are sent only for `CUSTOM` and only once both are valid
and in order (otherwise the report waits and says what is missing). `schoolId` is sent only to the five
aggregated reports; `administrativeUnitId` to every report. The subject pickers use the documented
selectors: `/reports/schools/{schoolId}/students` and `/groups` (server search), and
`/teachers/organizations/{orgId}` (no search: all pages are loaded once, then filtered locally).

**Exports.** `GET /reports/{kind}/{csv|xlsx}` with the same query minus `page`/`pageSize` (the file is
the complete report). Fetched as a Blob through `httpClient`, saved through an object URL with the
`Content-Disposition` name (fallback `qsms-{kind}-report-{period}.{ext}`). Error bodies arrive as
Blobs and are parsed back into `HttpError` so the usual messages apply. One export runs at a time.

**Display rules.** Counts are shown exactly as returned (a real 0 is 0). A missing value is never 0:
a category without scores reads "No scores", an absent exam "No score", an unnamed record a
neutral label. No percentages, ranks or totals are computed by the client (the teacher report does
not sum its groups). Every query key starts with `['reports' | 'activity', organizationId]`, and
placeholder data is only kept within the same organization.

**Activity log.** Filters: action (multi), actor (`OrganizationUserPicker`), school (`SchoolPicker`),
from/to, sort by timestamp. **Not offered:** module and entity type (no documented values) and
free-text search (none in the API). Entity type, id and module are shown as stored, left-to-right.

### 25.1 Swagger 0.74.0 update

| Route                           | Endpoint                                 | Notes                                                                                                                                                                         |
| ------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/org/reports/parents`          | `GET /reports/parents` (`/csv`, `/xlsx`) | one row per Parent of the active organization; **no period**; `schoolId`, `administrativeUnitId`; `page`, `pageSize=20`; `totals.parents` counts every Parent                 |
| `/org/reports/parent?parentId=` | `GET /reports/parent` (`/csv`, `/xlsx`)  | `period` (+ dates), `parentId`, `administrativeUnitId`; pages of **children**; each child is a complete `StudentReport`, rendered with the student report's `StudentSections` |

The Parents list is the only documented source of a `parentId`, so the Parent report is opened
from a row of the list (the whole row is clickable, the name is a link). The id in the address is
only a request: the API checks it against the active organization (`403 REPORT_SCOPE_FORBIDDEN`).
The list has no search, sort or period in the contract, so none is offered and nothing is filtered
or sorted on the client. The exports drop `page`/`pageSize` (the complete report); the Parents
file has no period in its fallback name.

**Activity log names.** Each record now carries `entityTypeName { ar, en }`, `entityName`,
`organizationName` and `schoolName`. The table shows the type in the interface language (the stored
`entityType` only when the label is null), the record name and the school when present; nothing
replaces a missing name (never the id). The details show every name, or "Not available", and keep
the stored type, id and module as technical details. The dashboard's recent-activity panel is
unchanged (it keeps its own labels).

**Not built:** reports for a Region Manager (the frontend has no Region Manager area yet).

## 26. School Manager area (phase 1: foundation and dashboard)

Swagger 0.77.2. The School Manager works in **one school: the session's ACTIVE entity**.

**Routing and guards.** `/school/*` sits next to `/org/*` in `route-config.ts` under the same
`RequireAuth allow={['ready']}`, then `RequireRole role="SCHOOL_MANAGER" entityKind="SCHOOL"`, then
the shared `AppShell`. `homeForSession()` sends a ready School Manager with an active school to
`/school`. A School Manager with several schools picks one first (`select-entity` step); another
active role sees the "belongs to another role" message, with a switch link when the role is held.
The sidebar (`navigationFor`) lists only built pages: phase 1 has the dashboard alone.

**Where it lives.** `features/schools` (features are organized by capability, and the dashboard
endpoint serves both the School Manager and the Organization Manager): `SCHOOL_AREA_ROUTES`
(`constants/routes.ts`), `useActiveSchoolId()` (`hooks/useActiveSchool.ts`, the ONLY school id the
area may send, read from the confirmed session, never the URL), `schoolAreaRoutes` (`routes.tsx`).
Query keys start with that id (`activeSchoolKeys`: `['active-school', schoolId, …]`); a switch
clears the whole cache.

| Route     | Endpoint                                             | Shown                                                                                                                                    |
| --------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `/school` | `GET /schools/{id}/dashboard` (`getSchoolDashboard`) | school name, code, status; business `date`; `generatedAt` in `timeZone`; the four `statistics`; `teacherAttendance`, `studentAttendance` |

**Display rules.** Every count, total and percentage is shown as returned; the client computes
none (the attendance ring draws the API's `presentPercentage` and `absentPercentage`; the rest of the
ring is "not recorded yet", which has no percentage in the contract). `total = 0` is said in words
("Nothing to count yet today"), never as 0%. A missing record is pending, never an absence, and the
page says so. The business date is the API's `date` (formatted as a calendar date, never shifted by
the browser) and the time is `generatedAt` read in the API's `timeZone` (`formatCalendarDate`,
`formatTimeInZone` in `lib/utils/format-date`; `formatPercent` in `lib/utils/format-number`).

**States.** Loading skeleton; a failure with no data shows the error and a retry (never zeros); a
failed refresh keeps the last figures with a warning that names the time they are from. `403
ACCESS_DENIED`, `404 SCHOOL_NOT_FOUND`, an answer for another school, or no active school show
`ActiveSchoolUnavailable` (choose another school). `401` and `403 ACCOUNT_INACTIVE` are handled by
the global auth bridge (refresh once, or end the session).

**Not built in phase 1:** every other School Manager module (students, teachers, parents, groups,
schedules, sessions, attendance recording, memorization, revision, evaluations, exams,
subscriptions, payments, Excel import, reports, activity log, notifications). Their endpoints exist
in Swagger; they belong to later phases and have no navigation entry.

## 27. People of the school (School Manager, phase 2)

Swagger 0.77.2. Three features, one per capability: `features/students`, `features/parents`,
`features/teachers`. Dependencies run one way: `students → parents` (the Parent picker, the Parent's
card and address) and every feature → `schools` (`SCHOOL_AREA_ROUTES`, `useActiveSchoolId`,
`activeSchoolKeys`). `parents` reads a Parent's children itself (`GET /students/parents/{id}`), so it
never imports `students`.

| Route                                       | Endpoints (all SCHOOL_MANAGER per `x-authorization`)                                                                                                                    |
| ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/school/students` · `/new` · `/:studentId` | `GET /students/schools/{schoolId}`, `POST /students`, `GET`/`PATCH /students/{id}`, `GET /students/{id}/history`, `POST /students/{id}/{deactivate,reactivate,archive}` |
| `/school/parents` · `/new` · `/:parentId`   | `GET /parents/schools/{schoolId}`, `POST /parents`, `GET`/`PATCH /parents/{id}`, `DELETE /parents/{id}/schools/{schoolId}`, `GET /students/parents/{parentId}`          |
| `/school/teachers` · `/new` · `/:teacherId` | `GET /teachers/schools/{schoolId}`, `POST /teachers`, `GET /teachers/{id}`, `DELETE /teachers/{id}/schools/{schoolId}`                                                  |

**Scope.** The school id sent (path or body) is always `useActiveSchoolId()`; query keys start with
it (`['students' | 'parents' | 'teachers', schoolId, …]`). A record is shown only when it belongs to the
active school (`student.schoolId`, `parent.schoolIds`, `teacher.schoolIds`), because the API also
serves the caller's other schools; otherwise (or on 403/404) `UnavailableRecord` is shown. A Parent's
children are filtered to the active school. `?parent=` on the student form only preselects a Parent
of the active school's list.

**Lists.** Only what each endpoint supports: page and `sort=createdAt|-createdAt` for Parents and
Teachers (the name lives on the account and cannot be sorted or searched), plus `filter[status]` and
`sort` by `createdAt`, `joinDate` or `fullName` for students. No list has a search in the API, so none
is offered. Page, sort and filters live in the URL (`hooks/useListSearchParams`).

**Registration.** Parents and Teachers: a three-part name (`accountNameSchema`), a phone, and for a
Parent an optional locality (the area is the school's). `accountCreated` decides the message: a new
account signs in with the phone and its last four digits and must change the password; a reused
account (same name) is unchanged. No password is ever shown. Business codes go on their field
(`*_IDENTITY_CONFLICT`, `*_ORGANIZATION_CONFLICT`, `*_ACCOUNT_INACTIVE`, `*_ALREADY_LINKED_TO_SCHOOL`
→ phone). Students: the Parent is chosen from the active school's Parents (every page loaded, then
filtered locally: the API has no search); the name is typed as the student's own first name plus
optional further parts, and the Parent's first and second names are inserted as parts 2 and 3, so
the documented rule holds by construction; the National ID is 14 digits (Arabic-Indic digits
converted); an empty join date is sent as `null` (the API uses today, Africa/Cairo).

**Student lifecycle.** ACTIVE → deactivate or archive; INACTIVE → reactivate or archive; ARCHIVED is
read-only (no edit, no action). Each transition takes an optional reason (≤ 500). `PATCH` sends only the
changed name and/or join date. The Parent, school and National ID never change (V1), so no
relationship editing exists. A refused change (`STUDENT_INVALID_STATUS_TRANSITION`, `STUDENT_ARCHIVED`,
concurrent change) reloads the student. History is shown newest first; the API returns the actor's
id only, so no actor name is shown.

**Not offered (no API):** search in any list, a Parent/Teacher name or phone change, a global
deactivation or deletion of a Parent or Teacher, a student transfer or Parent change, restoring an
archived student, and anything about groups (a later phase).

**Shared additions.** `components/shared`: `DetailSection` + `DetailRow`, `UnavailableRecord`;
`hooks/useListSearchParams` (page, sort and extra filters in the URL); `lib/utils/format-date`:
`formatCalendarDate(value, language, 'medium')` and `isCalendarDate`; `features/auth`:
`accountNameSchema` (exactly three parts) and `nameParts`; `features/schools`: `useActiveSchool()`
(`GET /schools/{id}` of the active school, whose address every Parent takes) and `addressUnits`.

## 28. Groups (School Manager, phase 3)

Swagger 0.77.2. `features/groups` owns groups, membership, the weekly schedule and the (read-only)
class sessions; `features/quran` owns the surah list. Dependencies: `groups → students, teachers,
quran, schools`. Neither `students` nor `teachers` imports `groups` (no cycle), so a student's
periods are read inside the group page (`GET /groups/students/{id}/assignments`, in a dialog).
Schedules and sessions have no route or menu entry of their own: they are tabs of the group page.

| Route / place             | Endpoints (all SCHOOL_MANAGER per `x-authorization`)                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/school/groups`          | `GET /groups/schools/{schoolId}` (`filter[status]`, `sort=createdAt\|name`)                                                                               |
| `/school/groups/new`      | `POST /groups`, `GET /quran/surahs`, `GET /teachers/schools/{schoolId}` (picker)                                                                          |
| `/school/groups/:groupId` | `GET`/`PATCH /groups/{id}`, `POST /groups/{id}/archive`, `PUT`/`DELETE /groups/{id}/teacher`                                                              |
| … `?tab=students`         | `GET`/`POST /groups/{id}/students`, `DELETE /groups/{id}/students/{studentId}`, `POST …/{studentId}/move`, `GET /groups/students/{studentId}/assignments` |
| … `?tab=schedule`         | `GET`/`POST /group-schedules/{id}/slots`, `PATCH`/`DELETE …/slots/{slotId}`, `GET …/slots/history`                                                        |
| … `?tab=sessions`         | `GET /sessions/groups/{groupId}` (`filter[status]`, `sort=scheduledStart`)                                                                                |
| … `?tab=history`          | `GET /groups/{id}/history`                                                                                                                                |

**Scope.** Query keys are `['groups', schoolId, …]`; the school sent is `useActiveSchoolId()`; a group
is shown only when `group.schoolId` is the active school (otherwise, or on 403/404, `UnavailableRecord`),
and its tabs are not loaded. Sessions not of this group are dropped.

**Rules shown, not re-implemented.** One teacher at most (assign/change/remove; the API checks the
teacher's other slots: `TEACHER_SCHEDULE_CONFLICT`). One student in one group at a time (the picker lists
the school's ACTIVE students, every page, minus the current members; `GROUP_STUDENT_ALREADY_ASSIGNED`
links to the student). Moving needs another ACTIVE group of the school and a reason (≤ 500). One slot per
weekday (taken days are disabled), `HH:MM` local wall-clock, end after start; a change is a `PATCH` of
what changed (the API retires the slot and answers its replacement). Archiving is final: the dialog says
it unassigns every student and retires the schedule; an archived group is read-only.

**Sessions** are created and moved by the system; the only state-changing operation
(`POST /sessions/{id}/cancel`) is TEACHER-only, so the tab is read-only. Times are shown in
Africa/Cairo (the API's business zone), dates from `occurrenceDate`.

**Not offered (no API or not SCHOOL_MANAGER):** search in any list, deleting a group or slot history,
restoring an archived group, creating/starting/cancelling a session, `GET /groups/teacher/{id}` (not
needed), anything about attendance, memorization, revision, evaluation or exams (later phases).

**Shared additions.** `components/ui/Tabs` (wraps, never scrolls sideways); `lib/utils/format-date`:
`formatWallClock(hhmm, language)` and `formatTimeInZone(…, { zoneName })`; `features/teachers`:
`TeacherPicker`, `useSchoolTeachers`; `features/students`: `StudentPicker`, `useActiveSchoolStudents`;
`features/quran`: `SurahPicker`, `SurahName`, `useSurahs`.

**Swagger update (still 0.77.2, 1 December 2026).** Read fields added to existing operations, all used:

- `GET /groups/schools/{schoolId}` items are `GroupWithSessionState` (`sessionState` required): the
  list has a "Session now" column (a pulsing `LiveBadge` while OPEN), move targets name it, and the
  group page links its badge to the Sessions tab.
- `GET /groups/teacher/{id}` (`groups.group.list-by-teacher`, SCHOOL_MANAGER) feeds the Teacher page
  (`teachers/components/TeacherGroupsSection`): every page, ACTIVE and ARCHIVED, sorted by name, kept
  to the active school (the API also returns the caller's other schools). The `teachers` feature reads
  it itself (its own `TeacherGroup` type, key `['teachers', schoolId, 'groups', teacherId]`), so it
  never imports `groups`. The removal dialog warns while the Teacher has active groups here.
- Students (`StudentWithGroup`: `groupId` / `groupName` on the list, `GET /students/{id}` and
  `GET /students/parents/{parentId}`): a Group column, a Group section on the student page, the group
  named in the archive dialog (archiving ends the period), the group of each Parent's child, and the
  Student picker (a student already in a group cannot be added; they are moved from their group).
  The change operations still answer a plain `Student`, so the known group is kept (cleared on archive).
- Parents (`ParentWithChildrenCount` on `GET /parents/schools/{schoolId}`): a Children column and the
  count in the Parent picker.

Invalidation follows the data: group and membership changes refresh `studentKeys.all`, `parentKeys.all`
and `teacherKeys.allGroups`; archiving a student refreshes `['groups', schoolId]` (the key the groups
feature owns; `students` cannot import it) and the Teachers' groups.

**Teacher page and the "session now" filter.** The Teacher page is a profile: a header (initials,
name as `h1`, phone with a call link, registration date, "Teaching now" while one of their groups is in
session), four figures computed from the answers (active groups, their students, in session now, other
schools), the groups as cards (in session first; archived on demand), the account card and a separate
"Remove from this school" card that says when the removal would be refused. The groups list filters by
session (`?session=OPEN|CLOSED`): the API has no such parameter, so `useGroupListBySession` reads every
group of the status filter (`groupsApi.every`, 100 per page, the API's sort), filters by `sessionState`
and pages the result here with the same page size. Lists showing `sessionState` refresh every minute
while open.

**People pages: one profile layout, this school only.** Teacher, Parent and Student pages share
`components/shared`: `ProfileHeader` (pattern band, initials from `lib/utils/initials`, role and
badges, the name as `h1`, a line of facts, actions such as `CallLink`) and `DangerZone` (the removal
card, with the reason it would be refused now). Teacher and Parent pages: under the header, the cards
side by side (account; address for a Parent; removal), then what the person has here at full width (a
Teacher's groups, a Parent's children). Student page: record and history in the main column; group,
Parent and address on the side. Nothing outside
the active school is shown: the "other schools" row and figure were removed (`schoolIds` is only used
to decide whether the record belongs to the active school), and every figure is computed from data
already kept to this school (`useTeacherGroups`, `useParentChildren`), e.g. the removal warnings.

## 29. Attendance and academic records (School Manager, phase 4)

Swagger 0.77.2. `features/academics` owns attendance, memorization, revision and evaluations for the
School Manager. Dependencies: `academics → groups, students, teachers, quran, schools`; none of them
imports `academics`. Its pages belong to a record of another feature, so the app nests them there:
`groups/routes` and `students/routes` export `createRoutes({ groupChildren | studentChildren })`, and
`route-config` passes `groupSessionRoutes` and `studentRecordRoutes`. There is no school-wide
attendance or academic list in the API, so there is no menu entry: a session is opened from its
group's Sessions tab, a record from the student's page.

| Page                                          | Endpoints (SCHOOL_MANAGER per `x-authorization`)                                                                                                                                                                                                                                                                       |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/school/groups/:groupId/sessions/:sessionId` | `GET /sessions/{id}`, `GET /groups/{id}`, `GET /groups/{id}/students` (every page), `GET /attendance/sessions/{id}`, `PUT /attendance/sessions/{id}/teacher`, `PUT /attendance/sessions/{id}/students/{studentId}`, `GET /recitation/sessions/{id}` (memorization and revision, §54), `GET /evaluations/sessions/{id}` |
| `/school/students/:studentId/record`          | `GET /students/{id}`, `GET /attendance/students/{id}`, `GET /memorization/students/{id}/records`, `GET /revision/students/{id}/records`, `GET /evaluations/students/{id}` (`sort=scheduledStart`, paged)                                                                                                               |

**Attendance.** The roster is the group's current students plus anyone with a record here who has
left since (named through `GET /students/{id}`). A choice is sent at once for ONE subject: a first
marking without a reason; a change opens a dialog that requires a reason (≤ 500, kept in the API's
history). `UNCHANGED` sends nothing new. A cancelled session cannot be marked; a former member can only
be corrected. Refusals caused by a change meanwhile (`ATTENDANCE_CONCURRENT_CHANGE`,
`…_SESSION_CANCELLED`, `…_STUDENT_NOT_IN_GROUP`, `…_CORRECTION_REASON_REQUIRED`) reload the
attendance and the session. Success replaces the record, refreshes the student's attendance history
and the dashboard's attendance counts. The summary counts only what was returned (present, absent,
not marked); nothing is marked or estimated by the page.

**Memorization, revision, evaluations** are read-only (every write is TEACHER only): scheduled
assignments, records with the API's `matchesAssignment`, what was set for the next session, and
scores on the 0–10 scale with the one note. Ranges are shown as the API calculated them (first and
last ayah with the surah names, ayah count, unit and amount).

**Not offered:** recording a whole class, the Teacher's GPS check-in, assignments, memorization or
revision records and evaluations (TEACHER only); cancelling a session (TEACHER only); attendance
correction history (no read endpoint); attendance rates or progress statistics (no endpoint, and
nothing is computed from partial pages); `GET /memorization/ayahs` and `GET /revision/ayahs` (used only
to enter ranges); exams, reports, notifications (later modules).

## 30. Exams (School Manager, phase 5)

Swagger 0.77.2, Module 30. `features/exams` owns exams. Dependencies: `exams → groups, students,
teachers, schools`; `academics → exams` (the student record's Exams tab uses `StudentExamHistory`);
`exams` imports none of them back. `DateTile` moved to `components/shared` (used by both).

| Page / place              | Endpoints (SCHOOL_MANAGER per `x-authorization`)                                                                                                                                                                                                                         |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/school/exams`           | `GET /exams/schools/{schoolId}` (`status`, `sort=startAt`, paged)                                                                                                                                                                                                        |
| `/school/exams/new`       | `POST /exams`                                                                                                                                                                                                                                                            |
| `/school/exams/:examId`   | `GET`/`PATCH`/`DELETE /exams/{id}`, `POST /exams/{id}/{schedule,cancel,complete,end}`, `PUT /exams/{id}/end-time`, `POST`/`DELETE /exams/{id}/examiners[/{teacherId}]`, `GET /exams/{id}/groups`, `GET /exams/{id}/groups/{groupId}/students`, `GET /exams/{id}/results` |
| student record, Exams tab | `GET /exams/students/{id}`                                                                                                                                                                                                                                               |

**Lifecycle.** Actions follow the status the API returns (`utils/exam-display.examActions`): edit,
cancel and delete before STARTED; schedule from DRAFT; change the end time while STARTED; complete
only STARTED without an end; end only COMPLETED; examiners until ENDED (not CANCELLED). Automatic moves
(start, completion at the end time) are never simulated: the exam and the list refresh every minute.
Each action is confirmed with its consequence; refusals caused by a status change reload the exam.

**Times.** Entered and shown in Africa/Cairo (`utils/cairo-time`: wall time ↔ UTC with the zone's
offset, DST included), sent in UTC.

**Read-only results.** The School Manager reads results and absences; recording a result
(`POST /exams/{id}/results`) is the assigned examiner's (TEACHER) and is not offered. Nothing is
ranked, averaged or computed; `maxTotal` is shown as returned.

**Not offered:** `GET /exams/schedule` (PARENT), `GET /exams/assigned` (TEACHER),
`POST /exams/{id}/results` (TEACHER). The exam has no name in the API, so it is named by its date.

## 31. Subscriptions & payments (School Manager, phase 6)

Swagger 0.77.2, Modules 33 and 34. `features/billing` owns subscriptions, payments and the school's
Collectors. Dependencies: `billing → students, schools, auth`; nothing imports `billing` back. One
sidebar item (`nav.billing`) opens the area; its sections are links (`BillingNav`), each with its URL.

| Page                                       | Endpoints (SCHOOL_MANAGER per `x-authorization`)                                                                                                                                                                                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/school/billing`                          | `GET /subscriptions/schools/{schoolId}/groups` (`filter[month]`, `sort=name`, paged), `GET …/groups/{groupId}/students`, `POST …/monthly`, `POST …/students/{studentId}`, `POST /payments/subscriptions/{id}`, `POST /subscriptions/{id}/waive` |
| `/school/billing/subscriptions`            | `GET /subscriptions/schools/{schoolId}` (`filter[month]`, `filter[status]`, `filter[studentId]`, `sort=month`, paged), record and waive as above                                                                                                  |
| `/school/billing/subscriptions/:id`        | `GET /subscriptions/{id}`, `GET /payments/schools/{schoolId}?filter[subscriptionId]`, record, waive, `POST /payments/{id}/reverse`                                                                                                                |
| `/school/billing/payments`                 | `GET /payments/schools/{schoolId}` (`filter[month]`, `filter[status]`, `filter[studentId]`, `filter[subscriptionId]`, `sort=recordedAt`, paged)                                                                                                   |
| `/school/billing/payments/:id`             | `GET /payments/{id}`, `POST /payments/{id}/reverse`                                                                                                                                                                                               |
| `/school/billing/collectors`               | `GET`/`POST /subscriptions/schools/{schoolId}/collectors`, `DELETE …/collectors/{userId}`                                                                                                                                                        |

**Months.** A billing month is `YYYY-MM` in Africa/Cairo (`utils/month`). Bulk and single creation
are for the current month only (the API decides it; nothing is sent). The month stepper never goes
past the current month. Statistics are shown exactly as returned (`paid`, `unpaid`, `waived`,
`withoutSubscription`, `total`); a student without a subscription is never shown as unpaid.

**No amounts.** The API has none: no price, currency, balance or total is shown or invented.
Payments are `CASH` only (`{ method: 'CASH' }`).

**Server truth.** No optimistic update. Every change (and every refusal caused by a change meanwhile,
e.g. `SUBSCRIPTION_ALREADY_PAID`, `*_CONCURRENT_MODIFICATION`) invalidates `['billing', schoolId]`
and everything is read again. The Oldest-Unpaid Rule (`OLDER_UNPAID_SUBSCRIPTIONS_EXIST`) and its
reverse (`NEWER_PAID_SUBSCRIPTIONS_EXIST`) are the API's: the confirmations explain them and the
refusal is shown as the API states it. Reversed payments stay listed as history.

**People.** Payments carry a student id only: names come from `GET /students/{id}`. "Recorded by"
is "You" for the signed-in account, the Collector's name when currently linked, otherwise "another
account" (never guessed). Collector registration reuses the account name/phone schemas; the outcome
(`accountCreated`) is explained like Teachers', and no password is ever shown. Ending a link affects
this school only (the account, role and other schools are untouched), and the dialog says so.

**Not offered:** `GET /subscriptions/collectors/me` (SUBSCRIPTION_COLLECTOR only) and any Collector
portal.

## 32. Reports (School Manager, phase 7)

Swagger 0.77.2, Reports module (Report Modules 37/38; no Module 12 permission id: `x-authorization`
names the roles and the reporting scope). `features/school-reports` holds the School Manager's pages;
it reuses the `reports` feature's endpoints, types and presentational parts (tables, figures,
breakdowns, score bars, the student sections, the CSV/Excel buttons) through its index, and leaves the
Organization Manager's pages unchanged (one additive change: `StudentSections` takes an optional
`groupHref`). Dependencies: `school-reports → reports, schools, groups, teachers, parents`; nothing
depends on it (detail pages link with `SCHOOL_AREA_ROUTES.reportOn`, from `schools`).

| Page                                         | Endpoints (all `GET`, roles include SCHOOL_MANAGER)                                       |
| -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `/school/reports` (overview)                 | `/reports/attendance`, `/memorization`, `/revision`, `/evaluation`, `/payment` (totals)   |
| `/school/reports/{attendance,memorization,revision,evaluation,payment}` | the same, full; `/{kind}/csv`, `/{kind}/xlsx`                |
| `/school/reports/group?groupId=`             | `/reports/group` (+ csv/xlsx); choice from `GET /groups/schools/{schoolId}`               |
| `/school/reports/student?studentId=`         | `/reports/student` (+ csv/xlsx); choice from `GET /students/schools/{schoolId}`           |
| `/school/reports/teacher?teacherId=`         | `/reports/teacher` every page (+ csv/xlsx); choice from `GET /teachers/schools/{schoolId}` |
| `/school/reports/parents`                    | `/reports/parents` (+ csv/xlsx)                                                           |
| `/school/reports/parent?parentId=`           | `/reports/parent` every page (+ csv/xlsx); choice from `GET /parents/schools/{schoolId}`  |

**Active school only.** For this role the API's scope is every school the manager actively runs. So
`schoolId` = the active school is ALWAYS sent where the API takes it (payment, attendance,
memorization, revision, evaluation, parents); `administrativeUnitId` is never sent. The student and
group reports are shown only when the answer's `schoolId` is the active school. The teacher and
parent reports take no `schoolId`: they are read whole (every page, 100 per page, at most 50 pages
or nothing is shown) and only the active school's stints/children are kept by their documented
`schoolId`; when anything was set aside, a notice says so and the files are not offered (they would
include the other school). Keys start with `['school-reports', schoolId]`; placeholders only within
the same school and report.

**Filters in the address.** `period` (THIS_MONTH default, LAST_MONTH, ACROSS_TIME, CUSTOM with
`from`/`to`, Africa/Cairo business dates, checked before sending), `group` (the API's `groupId`
filter of the four learning reports), `page`, and the subject (`studentId`, `groupId`, `teacherId`,
`parentId`). Every link between reports keeps the period: school → group → student, teacher → group,
parents → parent → child.

**Exact figures only.** Overview and figures use the API's `totals` (documented to cover every row,
not the page). Charts (Recharts) are drawn only from complete answers: the payment report's rows
(one per billing month that has data; months without data are not drawn as zeros) and the attendance
report's student rows summed per group (the attendance report is never paged). Averages are the
API's; a missing average is "No scores", never 0. No amount, rate, grade or ranking is created.

**Files.** `GET /reports/{kind}/csv|xlsx` with the report's query minus `page`/`pageSize` (the file is
the complete report); the file name comes from `Content-Disposition`.

**Not offered:** `GET /reports/schools/{schoolId}/groups|students` (not authorized for this role;
the school's own lists are used instead), `administrativeUnitId` (refused for this role), and any
report not in the Reports module (for example exam statistics across a school: the API has none).

## 33. Excel import and activity log (School Manager, phase 8)

Swagger 0.77.2. Two features, each a sidebar item: `excel-import` (`/school/import`, also linked from
the students list) and `school-activity` (`/school/activity`). Dependencies: `excel-import → schools,
reports` (the file-name and Blob-error helpers); `school-activity → activity-log, schools, auth,
teachers, billing`. The Organization Manager's activity log is unchanged; its record dialog now wraps
an exported `ActivityRecordView` that takes the record query, so each area reads in its own scope.

| Page                                | Endpoints (SCHOOL_MANAGER, permission id)                                          |
| ----------------------------------- | ---------------------------------------------------------------------------------- |
| `/school/import`                    | `GET /excel-imports/template?language=ar\|en` (`excel-import.template.download`), `POST /excel-imports/previews?schoolId=` multipart `file` (`excel-import.preview.create`) |
| `/school/import/:previewId?page=`   | `GET /excel-imports/previews/{id}?page=&pageSize=50` (`…preview.read`), `POST …/{id}/confirm` (`…preview.confirm`), `POST …/{id}/cancel` (`…preview.cancel`) |
| `/school/activity?action=&actor=&from=&to=&sort=&page=&record=` | `GET /audit-logs` (`audit.log.list`), `GET /audit-logs/{id}` (`audit.log.read`) |

**Import workflow, as the API defines it.** The upload is checked here only for what is documented
(one `.xlsx`, not empty, ≤ 10 MB); the API validates the content and the 10,000-row limit. Its answer
is a PENDING preview (nothing written), kept 24 hours; the preview id is in the address (there is no
list endpoint). The page shows the API's summary, plan (new/existing), every finding with the API's
own message in the UI language, and the rows paged by the API. "Import" is offered only when
`canConfirm`; confirming is all or nothing; the page says "imported" only when the API returns
CONFIRMED with its `result`. Refusals that mean the preview changed (`…NOT_PENDING`, `…STALE`,
`…COMMIT_FAILED`, `…EXPIRED`, `…CONFIRMATION_BLOCKED`) read it again. After a confirmed import the
caches of students, parents, teachers, groups, the dashboard and the reports of the school are read
again. `schoolId` is always the active school; a preview of another school is not shown.
`EXCEL_IMPORT_MISSING_COLUMNS` / `…DUPLICATE_COLUMNS` show the API's message (it names the columns).

**Activity log.** The API limits a School Manager to the ACTIVE school; `filter[schoolId]` names it
too. Documented filters only: actions (`filter[action]`), the person (`filter[actorUserId]`: you, the
school's teachers and collectors by their account id), days (`filter[from]`/`filter[to]`, inclusive,
UTC, said on the page) and `sort=timestamp|-timestamp`; pages from the API. Entries are a timeline
grouped by Cairo day; names are the API's (a missing name is said, never replaced by an id). The open
entry is `?record=`; 404 `AUDIT_RECORD_NOT_FOUND` is a neutral "not available".

**Not offered:** a downloadable error report (no endpoint: findings come inside the preview), a list
of past previews (no endpoint), `filter[module]` / `filter[entityType]` (no documented values),
`filter[organizationId]` (meaningless for this role), and the manager/region-manager history endpoints
(ORGANIZATION_MANAGER only).

## 34. Teacher area (Teacher phase 1: foundation and dashboard)

Swagger 0.77.2. The Teacher works in **one school: the session's ACTIVE entity** (`switch-entity`
documents the Teacher's entity as a school, like the School Manager's).

**Routing and guards.** `/teacher/*` sits next to `/org/*` and `/school/*` in `route-config.ts` under
the same `RequireAuth allow={['ready']}`, then `RequireRole role="TEACHER" entityKind="SCHOOL"`, then
the shared `AppShell`. `homeForSession()` sends a ready Teacher with an active school to `/teacher`
(a Teacher without one still lands on `/account`, and one with several schools chooses first:
`select-entity`). A Teacher opening `/school/*` or `/org/*` sees the "belongs to another role"
message; a School Manager holding the Teacher role is offered the switch on `/teacher`. The sidebar
(`navigationFor`) has a "Teaching" section listing only built pages (phase 1: the dashboard; phase 2
adds Groups and Weekly schedule, §35).
Account, devices, password, language, theme and role/entity switching are the existing shell's.

**Where it lives.** `features/teacher-workspace`: `TEACHER_AREA_ROUTES` (`constants/routes.ts`,
exported), `teacherAreaRoutes` (`routes.tsx`), keys `['teacher-workspace', schoolId, …]` (the active
school from `useActiveSchoolId()`, never the URL; a switch clears the whole cache). Dependencies:
`teacher-workspace → auth, schools, groups, teachers, quran`; nothing imports it except the app. Reused
from their features: the `Teacher`, `ClassSession` and `GroupWithSessionState` types, `ClassSessionBadge`,
`SurahName`, `BUSINESS_TIME_ZONE`, `DAYS_OF_WEEK` (now exported by `groups`), and the `groups:` /
`teachers:` labels for weekdays, session states, learning modes and "Teaching now".

| Section       | Endpoint (TEACHER only, `x-authorization`)                                               | Shown                                                                     |
| ------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Header        | `GET /teachers/me` (`teachers.teacher.read-own`)                                         | name, the active school's linked status, how many other schools           |
| At a glance   | `GET /groups/mine` (`groups.group.list-own`), `GET /group-schedules/mine` (`…schedule.list-own`) | active groups, students in them (sum of `studentsCount`), weekly slots    |
| Today         | `GET /group-schedules/mine`, `GET /sessions/mine` (`sessions.session.list-own`, PROVISIONAL) | today's sessions with their status, today's slots without a session yet  |
| This week     | `GET /group-schedules/mine`                                                              | the slots per weekday, Saturday first, today marked                       |
| Your groups   | `GET /groups/mine`, `GET /quran/surahs` (`quran.structure.read`)                         | name, students, learning mode, starting surah, `sessionState`, its slots |

**Scope.** The `/…/mine` endpoints take no id (the API derives the Teacher from the token) and answer
for EVERY school of the Teacher. Each list is kept to the active school by its documented `schoolId`
before it is cached; the other schools are only counted (from `Teacher.schoolIds`) with a "Switch
school" link. When the profile no longer lists the active school, nothing is shown and another school
can be chosen; `403 ACCESS_DENIED` / `404 TEACHER_NOT_FOUND` on `/teachers/me` show "profile not
available". `401` and the other `403` codes are the global auth bridge's.

**Today, from the contract.** The system creates a session only 15 minutes before its start, so
what is still ahead comes from the weekly schedule, never from sessions. `GET /sessions/mine` has no
date filter: pages are read with `sort=-scheduledStart` (20 per page, at most 10 pages) until a
session of an earlier `occurrenceDate` appears, and only today's are kept. "Today" and the clock are
the business zone's (Africa/Cairo, `utils/business-clock`), re-read every 30 seconds; lists showing
`sessionState`/session status refresh every minute. A slot without a session is "Later today" or "No
session listed", never assumed held, missed or attended. The spotlight is the session OPEN or
IN_PROGRESS, else the next one; an empty day names the next weekday with a slot.

**Exact figures only.** The three counts come from complete answers (every page) of the active school;
a student is in one group at a time, so `studentsCount` adds up without double counting. A failed
source reads "Not available", never 0. Each section has its own skeleton, error with retry, and a
warning when a refresh fails over data already shown.

**Not offered in phase 1 (later Teacher phases, or not authorized for TEACHER):** group, student,
schedule and session pages (added in phase 2, §35, which also made the dashboard's cards and rows links); attendance and check-in; memorization,
revision and evaluation workflows; `GET /exams/assigned` and exam work; notifications (no phase of the
roadmap names them yet); the Teacher's reports. `GET /reports/teacher` is not authorized for TEACHER,
and no Teacher endpoint returns attendance rates, progress or history totals, so the dashboard
computes none. `GET /schools/{id}` and `GET /schools/{id}/dashboard` are not authorized for TEACHER:
the school is named from the confirmed session (`AvailableEntity.name`).

## 35. Teacher groups, students, schedule and sessions (Teacher phase 2)

Swagger 0.77.2. Still `features/teacher-workspace`, under `/teacher` (same guards as §34). New
dependencies: `teacher-workspace → students` (`StudentStatusBadge`); `groups` now also exports
`ReasonField`, `ScheduleSlot`, `SessionSort`, `CLASS_SESSION_STATUSES`, `MAX_GROUP_REASON_LENGTH`.

| Route                                         | Endpoints (TEACHER per `x-authorization`)                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/teacher/groups`                             | `GET /groups/mine` (every page), `GET /group-schedules/mine`                                                                                     |
| `/teacher/groups/:groupId` (`?tab=`)          | `GET /groups/{id}`; students `GET /groups/{id}/students`; schedule `GET /group-schedules/{id}/slots`; sessions `GET /sessions/groups/{id}`     |
| `/teacher/groups/:groupId/students/:studentId` | `GET /students/{id}` (`StudentTeacherView`: name, status, join date only), `GET /groups/{id}`                                                    |
| `/teacher/groups/:groupId/sessions/:sessionId` | `GET /sessions/{id}`, `GET /groups/{id}`, `GET /teachers/me`; `POST /sessions/{id}/cancel` (`sessions.session.cancel`, TEACHER only)            |
| `/teacher/schedule`                           | `GET /group-schedules/mine`, `GET /groups/mine` (for "in session now")                                                                          |

Permissions: `groups.group.read`, `groups.group.list-students`, `groups.schedule.read`,
`students.student.read` (APPROVED); `sessions.session.read` (PROVISIONAL); `sessions.session.cancel`
(APPROVED). The Teacher reads ACTIVE groups they teach only; anything else is `403 ACCESS_DENIED`.

**Scope.** Keys `['teacher-workspace', schoolId, 'group', groupId, …]`. A group, student or session is
shown only when its `schoolId` is the active school (and a session only under the group the address
names); `403`, `404` or `VALIDATION_FAILED` show `UnavailableRecord`, other failures an error with a retry.

**Sessions are listed per group.** `GET /sessions/mine` covers every school of the Teacher with no
school filter, so its server pages cannot be kept to the active school; the group's
`GET /sessions/groups/{id}` is paged, sorted (`scheduledStart`) and filtered (`filter[status]`) exactly,
so sessions are read there (the group's Sessions tab), and the dashboard's "Today" links to them.

**Cancelling a session.** Offered only while the session is OPEN or IN_PROGRESS and its `teacherId` is the
caller's Teacher record (`GET /teachers/me` → `id`); the API checks again
(`CLASS_SESSION_NOT_ASSIGNED_TEACHER`, `409 CLASS_SESSION_NOT_CANCELLABLE`). The reason is required (1–500
after trimming; empty is refused before sending). No optimistic update: the API's session replaces the
cached one, then the group's sessions, the group (`sessionState`) and the Teacher's own lists are read
again; a refusal because the session moved reloads it and the dialog stays open to say why. A Teacher's
own cancellation reads "You cancelled this session" (`cancelledBy` is the account's user id).

**Read only, as the contract says.** Membership, the weekly schedule and the sessions' states belong to the
School Manager and the system. The student page shows the Teacher view only (no National ID, Parent,
address or group from the API; the group is the one of the address, read through `GET /groups/{id}`).
The weekly schedule's three figures (slots, groups, total length) are computed from the complete
`GET /group-schedules/mine` answer of the active school.

**Not offered in phase 2:** attendance and check-in (added in phase 3, §36), memorization, revision, evaluations and exams on a session
or student page (later Teacher phases); a cross-school "all my sessions" list (see above); slot history
(`…/slots/history` is SCHOOL_MANAGER only); `GET /students/mine`, `GET /parents/me` (PARENT only).

## 36. Teacher attendance (Teacher phase 3)

Swagger 0.77.2, Module 26 (Attendance) behind Smart Guard (Module 25). The attendance is a section of
the Teacher's session page (`/teacher/groups/:groupId/sessions/:sessionId`); there is no other route.
New dependencies: `teacher-workspace → academics` (`AttendanceToggle`, `AttendanceStatusBadge`,
`isCorrected`, the attendance types and labels) and `→ public-creation` (`useGeolocation`, `Gps`,
`MAX_GPS_ACCURACY_METERS`, the `registration:gps` wording); both now export them (additive).

| Action                    | Endpoint                                                    | Permission (TEACHER)                      |
| ------------------------- | ----------------------------------------------------------- | ----------------------------------------- |
| Read                      | `GET /attendance/sessions/{id}`                             | `attendance.session.read` (APPROVED)      |
| Roster (who can be marked) | `GET /groups/{id}/students`, every page                    | `groups.group.list-students` (APPROVED)   |
| Students (batch)          | `POST /attendance/sessions/{id}/students` `{ gps, records }` | `attendance.student.record` (APPROVED)    |
| Own check-in              | `POST /attendance/sessions/{id}/teacher/check-in` `{ gps, reason? }` | `attendance.teacher.check-in` (APPROVED) |

**Who and when.** Only the Teacher assigned to the session (`session.teacherId` = `GET /teachers/me` →
`id`) reads or writes its attendance; for another Teacher's session the section says so and nothing is
requested. Writing is offered while the session is OPEN or IN_PROGRESS (Smart Guard's window: from 15
minutes before the start through the scheduled end); SCHEDULED, COMPLETED and CANCELLED sessions show the
records read only, with the reason. The attendance refreshes every minute while writable.

**GPS.** Each write takes ONE fresh reading of the device (`useGpsAction` over `useGeolocation`; no
fallback exists in the API). A reading less precise than the documented 20 m is not sent; a refused or
failed device location is explained with the app's existing GPS wording. Distance to the school (50 m),
the window, the school's status and ownership are decided by the API (`SMART_GUARD_*`, now with their
own messages in `common:errors.codes`).

**Students: a draft, saved as one batch.** The sheet lists the group's current students (roster order)
with their record, then anyone with a record who left the group since (read only, named "a student of
this school": the API does not give a Teacher their name). Choices stay a draft until "Save attendance";
a choice equal to the saved status is not sent (it would be UNCHANGED). A first marking needs nothing;
changing a saved record is a correction and that student's reason is required before sending (the API
rejects the whole batch otherwise). At most 200 records per save. "Mark the rest present" fills the
draft for unmarked current students only when the Teacher presses it; nobody is ever marked
automatically. The confirmation counts the API's outcomes (RECORDED, CORRECTED).

**Teacher check-in.** PRESENT only. Not offered once PRESENT. An ABSENT record (the system's, at the end
of the session or on cancellation, or the School Manager's) is corrected by checking in with a reason.

**Server truth.** No optimistic update: after a write the attendance is read again. Refusals keep the
draft and are shown as the API states them; those meaning something changed reload what changed:
`ATTENDANCE_CONCURRENT_CHANGE` and `ATTENDANCE_CORRECTION_REASON_REQUIRED` (the attendance),
`ATTENDANCE_STUDENT_NOT_IN_GROUP` (+ the roster), `SMART_GUARD_OUTSIDE_SESSION_WINDOW`,
`SMART_GUARD_SESSION_CANCELLED`, `ATTENDANCE_SESSION_CANCELLED`, `SMART_GUARD_NOT_SESSION_TEACHER`
(+ the session).

**Not offered:** a correction history (no read endpoint); attendance rates or totals beyond "marked of
the group" (no endpoint; nothing is estimated); marking a former member (the API accepts current
members only); memorization (phase 4, §37), revision, evaluations, exams (later Teacher phases).

## 37. Teacher memorization (Teacher phase 4)

Swagger 0.77.2, Module 27 (Memorization) with ranges from Module 22 (Quran Range Engine). The session page
now has tabs (`?tab=attendance` default | `memorization`; later phases add theirs); each tab's data is
read only when it is opened. `academics` now also exports `RangeView`, `MatchBadge` and the study types.

| Action                         | Endpoint                                                          | Permission (TEACHER)                        | When                     |
| ------------------------------ | ----------------------------------------------------------------- | ------------------------------------------- | ------------------------ |
| Read                           | `GET /recitation/sessions/{id}` (its `memorization`; §54)         | `memorization.session.read`                 | the assigned Teacher     |
| Record (batch, 1–200, atomic)  | `POST /recitation/sessions/{id}/records` `{ gps, memorization }`  | `memorization.record.record` + Smart Guard  | OPEN or IN_PROGRESS      |
| Correct a record               | `PUT /memorization/records/{id}` `{ gps, range, reason? }`        | `memorization.record.correct` + Smart Guard | same session, OPEN/IN_PROGRESS |
| Next session's assignment      | `POST /recitation/sessions/{id}/assignments` `{ memorization: [{ studentId?, range }] }` | `memorization.assignment.manage` (no GPS) | IN_PROGRESS only         |
| Change / cancel it             | `PUT /memorization/assignments/{id}` · `POST …/{id}/cancel`       | `memorization.assignment.manage` (no GPS)   | IN_PROGRESS only         |

All APPROVED. Surah names and ayah counts: `GET /quran/surahs` (`quran.structure.read`).

**Ranges.** The Teacher gives a start (surah and ayah), a unit (ayahs, pages, quarters, lines, surahs), an
amount and a direction (default: the group's progression). The form checks only what it can know (a surah,
an ayah within it, a whole amount ≥ 1, Arabic-Indic digits accepted); the ayahs covered, the end of the
Quran and every other rule are the Range Engine's (`QURAN_RANGE_*`). Ranges are shown as the API
calculated them (`RangeView`); an assignment's own request is re-sent as stored ("as assigned").

**Learning mode.** A GROUP-mode group has ONE shared assignment (no `studentId`); an INDIVIDUAL group one
per current student. The sheet takes each student's scheduled assignment accordingly.

**Records.** Each student's records in this session are listed (several are allowed; nothing is
overwritten), each with the API's `matchesAssignment` ("Matches the assignment" / "Different" / "Nothing
was assigned"; never computed here). A student who recited the assignment is ticked "As assigned" and saved
with the others in ONE batch (one GPS reading, at most 200); any other range is recorded from a dialog
(a batch of one). A record is corrected from a dialog (range + optional reason) while the session is open;
"Corrected" shows when `updatedAt` differs from `recordedAt`. The correction history itself is not shown:
the API has no endpoint to read it.

**Next session.** Set, changed or cancelled while this session is IN_PROGRESS; cancelled ones stay listed.
In an INDIVIDUAL group, a student who did not fulfil their scheduled assignment (no record with
`matchesAssignment: true`) is flagged and the form starts from that assignment; the API enforces the rule
(`MEMORIZATION_REPEAT_REQUIRED`).

**Server truth.** No optimistic update: every write is followed by reading the memorization again.
Refusals are shown as the API states them (new `common:errors.codes` for `MEMORIZATION_*` and
`QURAN_RANGE_*`), ticks and forms are kept, and refusals meaning something changed reload it: the
memorization (`…_ALREADY_DEFINED`, `…_CANCELLED`, `…_NOT_FOUND`, `…_STUDENT_NOT_IN_GROUP` + the roster) or
the session (window closed, cancelled, not the session's Teacher).

**Not offered:** the correction history (no read endpoint for a Teacher; `GET /memorization/students/{id}/records`
is SCHOOL_MANAGER and PARENT only); recording a former member (current members only); revision,
evaluations, exams (later Teacher phases).

## 38. Teacher revision (Teacher phase 5)

Swagger 0.77.2, Module 28 (Revision) with ranges from Module 22. The session page gains a third tab
(`?tab=revision`), read only when opened.

| Action                           | Endpoint                                                                      | Permission (TEACHER)                    | When                           |
| -------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------- | ------------------------------ |
| Read                             | `GET /recitation/sessions/{id}` (its `revision`; §54)                         | `revision.session.read`                 | the assigned Teacher           |
| Record (batch, 1 to 200, atomic) | `POST /recitation/sessions/{id}/records` `{ gps, revision }`                  | `revision.record.record` + Smart Guard  | OPEN or IN_PROGRESS            |
| Correct a record                 | `PUT /revision/records/{id}` `{ gps, range, reason? }`                        | `revision.record.correct` + Smart Guard | same session, OPEN/IN_PROGRESS |
| Next session's assignment        | `POST /recitation/sessions/{id}/assignments` `{ revision: [{ studentId?, range }] }` | `revision.assignment.manage` (no GPS)   | IN_PROGRESS only               |
| Change / cancel it               | `PUT /revision/assignments/{id}` and `POST /revision/assignments/{id}/cancel` | `revision.assignment.manage` (no GPS)   | IN_PROGRESS only               |

All APPROVED; every write is TEACHER only, and the application further requires the Teacher assigned to
the session (a School Manager can neither record, correct nor define).

**One implementation for both studies.** Memorization and revision share their shapes (`SessionStudy`);
only the range, the endpoints and the wording differ. `types/study-kit.types.ts` describes what a study
provides (its query, its mutations, how an API range is re-sent, its range form) and
`components/study-kits.ts` provides `MEMORIZATION_KIT` and `REVISION_KIT`. `SessionStudySection`,
`StudyRecordsSheet`, `NextAssignmentPanel` and the generic `RangeDialog` take a kit (they replace
`SessionMemorizationSection` / `MemorizationRecordsSheet`; memorization behaves exactly as in §37). Helpers
shared by both moved from `utils/memorization.ts` to `utils/study.ts`. Wording is per study
(`teacherWorkspace:memorization.*` / `revision.*`).

**Revision ranges** are entered in EXACTLY ONE of two forms, chosen with two radio buttons:
A — a unit (ayahs, pages, quarters, surahs; no lines), a start, an amount and a direction. With ayahs the
start is an ayah inside a chosen surah (`{ unit, surah, start, … }`); with pages a page number, with
quarters 1–240, with surahs a chosen surah (`{ unit, start, … }`, never `surah`). Changing the unit clears a
typed start, which meant something else. B — complete surahs from one to another (`{ fromSurah, toSurah }`;
backward when the first comes later). The form checks what it can know (required fields, whole numbers ≥ 1,
the ayah within its surah, the quarter within 240); a page beyond the Mushaf and every other rule are the
Range Engine's (`QURAN_RANGE_*`, `REVISION_*`). An API revision range keeps the Teacher's `input`; "as
assigned" re-sends that input as it is, and a form opened from a range starts from it. An incomplete
`input` (not documented) cannot be re-sent: its "As assigned" tick is not offered.

Records, corrections, the next session's assignment, learning mode, repeat rule
(`REVISION_REPEAT_REQUIRED`), server truth and the refusals that reload what changed follow §37 with the
`REVISION_*` codes (new `common:errors.codes`). `QURAN_RANGE_START_INVALID` now reads "This starting point
does not exist", since a revision start can be a page or a quarter.

**Not offered:** the correction history and `GET /revision/students/{id}/records` (SCHOOL_MANAGER and
PARENT only); `GET /revision/ayahs` (the Quran's ayahs, page by page: the forms need only the surahs and
their ayah counts, already read from `GET /quran/surahs`); recording a former member; evaluations and exams
(later Teacher phases).

## 39. Teacher evaluations (Teacher phase 6)

Swagger 0.77.2, Module 29 (Evaluation). The session page gains a fourth tab (`?tab=evaluations`), read
only when opened.

| Action                                   | Endpoint                                                     | Permission (TEACHER)                     | When                 |
| ---------------------------------------- | ------------------------------------------------------------ | ---------------------------------------- | -------------------- |
| Read                                     | `GET /evaluations/sessions/{id}`                             | `evaluation.session.read`                | the assigned Teacher |
| Record and modify (batch, 1-200, atomic) | `POST /evaluations/sessions/{id}/records` `{ gps, records }` | `evaluation.record.record` + Smart Guard | see the window below |

Both APPROVED; the write is TEACHER only, for the Teacher assigned to the session (a School Manager cannot
create, modify or correct evaluations).

**Who is evaluated in what.** The tab also reads what the Teacher may already read for the session: the
roster, the attendance (`GET /attendance/sessions/{id}`) and the scheduled assignments
(`GET /recitation/sessions/{id}`, through the same query key as their tabs: one request for all three;
§54). A student with the scheduled memorization only gets MEMORIZATION, PERFORMANCE, TAJWEED; revision
only REVISION, PERFORMANCE, TAJWEED; both all four; neither nothing ("nothing to evaluate"). The assignment
that applies follows the learning mode (shared or the student's own, ACTIVE). A student marked ABSENT
cannot be evaluated; an unmarked one can. An existing evaluation keeps its own categories. Former members
with an evaluation are listed read only. The API stays the judge (`EVALUATION_CATEGORIES_MISMATCH`,
`EVALUATION_NO_APPLICABLE_ASSIGNMENT`, `EVALUATION_STUDENT_ABSENT` reload the evaluations, the assignments or
the attendance).

**Window** (`utils/evaluation-draft.ts`, by the session's SCHEDULED times, refreshed every 30 s): from 15
minutes before the start through the end, record and modify; for the 15 minutes after the end, only
missing evaluations (saved scores are shown read only); then closed; never for a cancelled session.

**Scores.** One field per category, 0 to 10 (decimal point, comma, the Arabic separator and Arabic-Indic
digits accepted; the API rounds to two decimals, nothing is rounded here). A new evaluation needs every
category once any field is touched, and may carry ONE note (at most 200 characters, sent only when not
blank, never editable afterwards). A modification sends only the scores that differ from the API's, and
never a note; an emptied score is an error. All changes are saved together with one GPS reading
(`RECORDED` / `UPDATED` counted in the confirmation). No optimistic update; refusals keep the draft and
reload what they say changed, as in §36-38. No score is ever defaulted.

**Not offered:** `GET /evaluations/students/{id}` (SCHOOL_MANAGER and PARENT only) and the EVALUATION
report (`/reports/evaluation*`, a report, kept for a later phase); previous scores (never stored).

## 40. Teacher exams, as an examiner (Teacher phase 7)

Swagger 0.77.2, Module 30 (Exams). New pages `/teacher/exams` and `/teacher/exams/:examId` (`?group=`),
and an "Exams" item in the Teacher's navigation.

| Action                       | Endpoint                                                | Permission (TEACHER)               | Who / when                               |
| ---------------------------- | ------------------------------------------------------- | ---------------------------------- | ---------------------------------------- |
| My exams                     | `GET /exams/assigned` (every page, `sort=-startAt`)     | `exam.assigned.read`               | current examiner; SCHEDULED to COMPLETED |
| One exam                     | `GET /exams/{id}`                                       | `exam.exam.read`                   | current examiner                         |
| Target groups, pending count | `GET /exams/{id}/groups`                                | `exam.exam.read`                   | current examiner                         |
| A group's pending students   | `GET /exams/{id}/groups/{groupId}/students` (paged, 50) | `exam.exam.read`                   | current examiner                         |
| Record one result            | `POST /exams/{id}/results` `{ studentId, scores, gps }` | `exam.result.record` + Smart Guard | current examiner; STARTED, before end    |

All APPROVED. `/exams/assigned` answers for every school of the Teacher: the list keeps the active school
(like the other `/mine` lists), and an exam of another school opens as "not available".

**Pages.** The list puts the exam in progress first, then the next to start, then the completed ones
(an ENDED exam, or one the Teacher was removed from, is no longer returned). An exam has no title: it is
named by its date, as on the School Manager pages. The exam page shows what it is (time, questions x
maximum, maximum total, targets), when results can be recorded (from the status: SCHEDULED not yet,
STARTED open, COMPLETED closed), the target groups with their pending counts as a picker, and the chosen
group's pending students. Statuses change by themselves at the start and end times, so the exam, the
list, the groups and the students refresh every minute.

**Recording.** A dialog asks for one score per question, in order, from 0 to the maximum per question
(decimal point, comma, Arabic separator and digits accepted; nothing rounded before sending) and shows
the total as the API will compute it (each rounded to two decimals, then summed: a preview only). It says
before saving that a result is final. One GPS reading. After a save the groups and pending students are
read again (the student leaves the list); `EXAM_RESULT_ALREADY_RECORDED`, `EXAM_STUDENT_NOT_TARGET` and
`EXAM_CONCURRENT_CHANGE` reload them; `EXAM_NOT_STARTED`, `EXAM_SUBMISSION_CLOSED`, `EXAM_NOT_EXAMINER`,
`EXAM_NOT_FOUND` and the window refusal reload the exam. Results are never shown to an examiner (no
endpoint gives them).

**Shared.** `exams` now also exports `ExamStatusBadge`, `useExamWhen`, `formatExamScore` and the pending
group/student types. `utils/score.ts` holds the score parsing shared with evaluations (§39).

**Not offered:** everything School Manager only (create, edit, schedule, cancel, complete, end, examiners,
`GET /exams/{id}/results`, a student's outcomes).

## 41. The Mushaf (Quran phase A)

Swagger 0.77.2, Module 21 (Quran structure), read only, `quran.structure.read` (every authenticated
role, APPROVED). New Teacher pages `/teacher/mushaf` (`?view=surahs|juz|hizb`),
`/teacher/mushaf/surahs/:surah` (`?ayah=`) and `/teacher/mushaf/pages/:page`, and a "Mushaf" item in the
Teacher's navigation. The reader's parts live in the `quran` feature (reusable by other areas); the pages
in `teacher-workspace`.

| Use                             | Endpoint                                                        |
| ------------------------------- | --------------------------------------------------------------- |
| Surah list (names, ayah counts) | `GET /quran/surahs` (already used)                              |
| A surah's ayahs, 100 at a time  | `GET /quran/surahs/{surah}/ayahs` (`pageSize=100`, `sort=ayah`) |
| A page's layout                 | `GET /quran/pages/{page}`                                       |
| Juz and hizb/quarter starts     | `GET /quran/juz`, `GET /quran/quarters`                         |
| Where the text comes from       | `GET /quran/dataset` (provider and name, shown under the index) |

Everything is cached for the session (`STALE_TIME.static`). Ayah blocks (`['quran', 'ayahs', surah,
block]`) are shared by the surah and the page views.

**Text.** Ayahs are shown exactly as returned (the number is part of the text; nothing is added or
changed). Quran text is always `lang="ar" dir="rtl"`, whatever the interface language. The basmala line is
Al-Fatiha's first ayah without its trailing number (the dataset has no separate basmala text); it is not
drawn for surahs 1 and 9. Juz, hizb and quarter starts come from the official `/juz` and `/quarters`
lists (gold labels before the ayah); page marks from each ayah's `firstPage`.

**Pages.** `/quran/pages/{page}` gives each line's kind and the ayahs it touches, not its words, so a page
cannot be cut line by line: it shows its banners and basmala where the layout puts them and the ayahs that
start on it, whole (an ayah continuing from the previous page belongs to that page). The page says so.

**Reader.** Previous and next surah or page, five text sizes, choosing an ayah (a button whose name is its
own text) keeps it in `?ayah=`, shows its page, juz and hizb, and is remembered as the place to continue
(`qsms.mushaf` in local storage, with the text size; nothing is sent to the API). The index searches
surahs by number (any digits) or name (diacritics, tatweel and hamza forms ignored).

**Font.** The text is made for the King Fahd Complex's Uthmanic Hafs font, which is not on npm and was not
downloaded: `globals.css` declares it from `public/fonts/uthmanic-hafs.woff2|ttf` (see
`public/fonts/README.md`); until the file is added the reader falls back to `--font-family-quran`. New
theme tokens: `font-quran`, `paper`, `paper-foreground`, `ornament`, `ayah-highlight` (light and dark).

**Next:** see §42.
`/quran/ayahs/{position}`, `/quran/surahs/{surah}/ayahs/{ayah}`, `/quran/quarters/{quarter}` and
`/quran/quarter-marks` are not used yet.

## 42. The Mushaf in memorization and revision (Quran phase B)

All reads, `quran.structure.read` (every authenticated role, APPROVED); nothing new is written.

| Use                                         | Endpoint                                                          |
| ------------------------------------------- | ----------------------------------------------------------------- |
| Choosing a memorization start from the text | `GET /memorization/ayahs` (`pageSize=100`, `sort=globalPosition`) |
| Choosing a revision start from the text     | `GET /revision/ayahs` (same parameters)                           |
| The ayah a range starts with                | `GET /quran/surahs/{surah}/ayahs/{ayah}`                          |
| Where a page starts                         | `GET /quran/pages/{page}` (its `firstAyah`, then that ayah)       |
| The quarter list                            | `GET /quran/quarters` (already read by the Mushaf)                |

**Show in the Mushaf.** Every range on the session page (scheduled, recorded, set for the next session,
cancelled) has a link that opens the reader in a new tab (nothing typed on the session page is lost) at
`/teacher/mushaf/surahs/{first surah}?from={first ayah}&until={last surah}:{last ayah}`. The reader
highlights the ayahs from `from` to `until` (global positions from the surah list's
`firstGlobalPosition`), brings the first into view, says what is highlighted and, when the range runs
into a later surah, links there with the same range. `?ayah=` (a chosen ayah) is separate and unchanged.

**Choosing a start from the text.** In the memorization form and the revision form (ayahs unit), "Choose
from the text" opens the Quran text 100 ayahs at a time from the study's own selection endpoint (the
endpoints say they are for this selection interface; they return the same Quran), opened at the form's
current start, with a surah jump and previous/next blocks. Tapping an ayah fills the surah and the ayah;
nothing is sent until the form is saved, and the API still validates the range.

**Previews.** Under the start: the ayah it starts with (ayahs: the typed or chosen ayah; surahs: ayah 1;
quarters: the quarter's start; pages: the page's first ayah, with "page N starts at ..."). A quarter is
chosen from the 240 quarters (number, hizb and quarter, where it starts; searchable), or typed when the
list is unavailable. A revision page must now be within the edition's 604 pages (as the API documents the
edition), besides the quarter within 240.

**Not used:** `/quran/ayahs/{position}`, `/quran/quarters/{quarter}`, `/quran/quarter-marks` (the
quarter positions are the `/quarters` records; the printed markers are evidence about the text only).

## 43. Parent area (Parent phase 1: foundation and dashboard)

**The Parent acts in no entity.** `AvailableEntity.kind` is ORGANIZATION, SCHOOL or REGION_ASSIGNMENT
only, so a Parent session has `entityKind: null` and is `ready` once its role is chosen (and the initial
password changed, which the auth flow already requires).

**Routing and guards.** `/parent/*` sits next to the other areas in `route-config.ts` under the same
`RequireAuth allow={['ready']}`, then `RequireRole role="PARENT" entityKind={null}`, then the shared
`AppShell`. `homeForSession()` sends a ready Parent to `/parent` (it used to land on `/account`). A
Parent opening another area sees the "belongs to another role" message; an account holding the Parent
role is offered the switch on `/parent`. The sidebar (`navigationFor`) has a "Family" section listing
only built pages (phase 1: the dashboard).

**Where it lives.** `features/parent-portal`: `PARENT_AREA_ROUTES` (`constants/routes.ts`, exported),
`parentAreaRoutes` (`routes.ts`), translations in the `parentPortal` namespace. With no entity, keys
start with the signed-in account's id (`['parent-portal', userId, …]`); signing out or switching role
clears the whole cache anyway. Dependencies: `parent-portal → auth, parents, students`; nothing imports it
except the app. Reused from their features: the `Parent` and `StudentWithGroup` types, `AddressDetails`
(`parents`), `StudentStatusBadge` and `STUDENT_STATUSES` (`students`).

| Section       | Endpoint (PARENT only, `x-authorization`)                                     | Shown                                                          |
| ------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Header        | `GET /parents/me` (`parents.parent.read-own`), `GET /students/mine`           | name, phone, how many children                                 |
| Your children | `GET /students/mine` (`students.student.list-own-children`), every page       | name, status, current group (or none), join date               |
| Your details  | `GET /parents/me`, `GET /administrative-units/{id}` (public, the area's name) | name, phone, address (area and locality), linked schools count |

**Rules.** Neither endpoint takes an id: the API derives the Parent from the token. Children are read
whole (every page, `pageSize=100`, `sort=fullName`, every status) and listed active first, then
inactive, then archived, by name within each. The count comes from that complete answer; a failed list is
"could not be loaded" with a retry, never 0 or an empty list. `403 ACCESS_DENIED` / `404
PARENT_NOT_FOUND` on `/parents/me` show "profile not available" and nothing else; any other failure of the
profile keeps the children and names the Parent from the session. `401` and the other `403` codes are the
global auth bridge's. Everything is read only: in V1 a Parent can change neither their details nor
anything about a child.

**Not offered in phase 1:** a child's page, group, schedule, attendance, memorization, revision,
evaluations, exams and reports (later Parent phases); notifications (to be decided: the endpoints are
open to every authenticated role). The National ID is not shown on the dashboard. **School names** are not
shown: the Parent has only `schoolIds` (`GET /schools/{id}` is not open to PARENT), so the dashboard counts
the linked schools without naming them.

## 44. A child's page (Parent phase 2: child, group and weekly schedule)

A new page `/parent/children/:studentId` (`PARENT_AREA_ROUTES.child(id)`); every card of the dashboard opens
it (the whole card, the name being the real link). The dashboard's crumb now sits on a pathless route above
both pages, so the child's page reads "Dashboard › Child".

| Section         | Endpoint (`x-authorization`)                                                  | Shown                                        |
| --------------- | ----------------------------------------------------------------------------- | -------------------------------------------- |
| Header, Details | `GET /students/{id}` (`students.student.read`; PARENT: own children only)     | name, status, join date, National ID, group  |
| Group           | `GET /groups/{id}` (`groups.group.read`; the Parent's view `GroupParentView`) | the group's name and its Teacher's name only |
| Weekly schedule | `GET /group-schedules/{id}/slots` (`groups.schedule.read`)                    | ACTIVE slots per weekday, Saturday first     |

**Access, as the API states it.** A student who is not the caller's child is `403 ACCESS_DENIED` (or `404
STUDENT_NOT_FOUND`): the page shows "not available" and nothing of it, and reads no group. The group and its
schedule are served to a Parent only for an ACTIVE group that holds one of their children NOW; a refusal
(`403 ACCESS_DENIED`, `404 GROUP_NOT_FOUND`) is said in words ("shown only while your child is in an active
group"), not as a failure. A child in no group (`groupId` null) reads neither. Other failures show the
failure with a retry, section by section. Times are the school's wall-clock times, shown as given; RETIRED
slots are left out. Keys: `child`, `group`, `groupSlots` under `['parent-portal', userId]`.

**Shared `QueryContent`.** The section states (skeleton, failure with retry, stale data with a warning)
moved from `teacher-workspace/components` to `components/feedback` (`QueryContent`, `SectionQuery`), now that
two features use them; the warning's wording moved to `common:feedback.stale`. The Teacher area imports it
from there; nothing else changed for it.

**Not offered in phase 2:** today's weekday is not marked in the week (the business clock lives in
`teacher-workspace`); the group's students, sessions and starting surah (not in the Parent's view of a
group); the school's name (see §43). Attendance, memorization, revision, evaluations, exams and reports
come in later Parent phases.

## 45. A child's attendance (Parent phase 3)

The child's page now has tabs, kept in the URL: **Overview** (the default: details, group, weekly schedule,
§44) and **Attendance** (`?tab=attendance`). Radix renders only the open tab, so only its data is read: the
group and its schedule are not read while the attendance is open, and the reverse.

| Use                    | Endpoint (`x-authorization`)                                                           |
| ---------------------- | -------------------------------------------------------------------------------------- |
| The child's attendance | `GET /attendance/students/{id}` (`attendance.student.read`; PARENT: own children only) |

**As the API returns it.** One page at a time (20, the API's pagination, `?page=` in the URL), by the session's
start: newest first (`-scheduledStart`, the default) or oldest first (`?sort=scheduledStart`), the only sort
the endpoint allows. Each row: the session's date (`occurrenceDate`) and time (`scheduledStart` in
Africa/Cairo), its group, the status (Present / Absent), and "Corrected by …" when the record changed after
its first marking (`isCorrected`). The total is the API's `meta.total`; no rate, streak or sum is computed.

**The record's group.** A Parent may read only the group that holds the child NOW, so a record of that group
shows its name (from the student read) and any other reads "An earlier group" (a student is in one group at a
time). Rows do not link to the session: PARENT has no session permission.

**Reused** from `academics` (its public API now also exports `HISTORY_SORTS`, `HistorySort`, `HistoryParams`):
`AttendanceStatusBadge`, `isCorrected`, the history sort labels, count, separator and correction wording
(`academics:history.*`, `academics:attendance.role.*`). Key: `childAttendance(userId, studentId, params)`; the
page shown stays while the next one loads, for the same child only.

**Not offered:** attendance rates or totals per status (the attendance report, a later Parent phase, gives
the API's counts); the session's own page.

## 46. A child's memorization and revision (Parent phase 4)

The child's page gains two tabs: **Memorization** (`?tab=memorization`) and **Revision** (`?tab=revision`),
each read only when opened.

| Use                  | Endpoint (`x-authorization`; PARENT: own children only)                 |
| -------------------- | ----------------------------------------------------------------------- |
| Memorization records | `GET /memorization/students/{id}/records` (`memorization.student.read`) |
| Revision records     | `GET /revision/students/{id}/records` (`revision.student.read`)         |

**As the API returns them.** One page at a time (20, `?page=`), newest session first by default or oldest
first (`?sort=scheduledStart`, the only sort allowed). Each row: when it was recorded and in which group (the
current one by name, any other "An earlier group", as in §45), the range as the API calculated it
(`RangeView`: first and last ayah with the surah names from `GET /quran/surahs`, ayahs covered, the unit and
amount, backward when so), `matchesAssignment` exactly as the API states it ("Matches the assignment",
"Different from the assignment", "Nothing was assigned"; never computed here), and "Corrected" when
`updatedAt` differs from `recordedAt` (§37). These records carry no session date, so the recording date is
shown. No link to the session (no session permission).

**One history component.** `ChildHistory` (count from `meta.total`, the order, loading, failure with a retry,
"nothing yet", the rows and the API's pagination) now serves attendance, memorization and revision;
`RecordGroupName` / `utils/record-group.ts` name a record's group. Reused from `academics` (its public API
now also exports `StudyKind`): `RangeView`, `MatchBadge`, the `StudyRecord` type and the history wording. Key:
`childStudy(userId, studentId, kind, params)`.

**Not offered:** "show in the Mushaf" for a range (the Mushaf reader's pages live in the Teacher area; a
Parent reader would be a decision of its own); the correction history (no endpoint returns it); the
assignments set for the next session (no Parent endpoint returns them).

## 47. A child's evaluations (Parent phase 5)

The child's page gains an **Evaluations** tab (`?tab=evaluations`), read only when opened.

| Use                     | Endpoint (`x-authorization`; PARENT: own children only)      |
| ----------------------- | ------------------------------------------------------------ |
| The child's evaluations | `GET /evaluations/students/{id}` (`evaluation.student.read`) |

**As the API returns them.** One page at a time (20, `?page=`), newest session first by default or oldest
first. Each row: the session's date and time and its group (`SessionWhen`, shared with the attendance rows),
the scores the API returned, each on the 0–10 scale in a fixed category order with its bar
(`EvaluationScores` from `academics`), and the Teacher's one note when there is one. Only the categories
returned are shown; nothing is averaged, summed or graded here. The API gives a Parent the current values
only (no earlier values or modification details exist for them), so no "corrected" mark is shown. The note is
the Teacher's free text, shown with `dir="auto"`. Key: `childEvaluations(userId, studentId, params)`.

**Not offered:** the assignment each score was given against (the API attaches it, but the School Manager's
history does not show it either; a later decision); averages or trends (the evaluation report, a later Parent
phase, gives the API's figures).

## 48. Exams for the Parent (Parent phase 6)

Two places: the child's page gains an **Exams** tab (`?tab=exams`) with that child's results, and a new page
`/parent/exams` ("Exams" in the sidebar, `PARENT_AREA_ROUTES.EXAMS`) lists the **exam schedule** of the
children's schools.

| Use                         | Endpoint (`x-authorization`)                                                     |
| --------------------------- | -------------------------------------------------------------------------------- |
| A child's results, absences | `GET /exams/students/{id}` (`exam.student.read`; PARENT: own children only)      |
| The exam schedule           | `GET /exams/schedule` (`exam.schedule.read`, PARENT only; no id: from the token) |

**A child's exams.** One page at a time (20), newest exam first by default; the page's order maps onto the
exam's start (`-startAt` / `startAt`, the only sort allowed). Each exam: its day and time (Africa/Cairo,
`useExamWhen`), then the total out of the maximum and each question's score as recorded (`QuestionScores`),
or "Absent" (no result, no score). Pending exams are never listed by the API; nothing is computed. No link to
the exam (the exam's page is the School Manager's).

**The schedule.** What the API gives a Parent: when, the school (an id), the status (never a draft) and
whether it is for the whole school. School names are not available to a Parent (§43), so a row names the
school by the caller's children at it (archived children left out); a school with none of them is named by
nothing. "Specific groups" does not say which: the page says such an exam may not include the child, and
points to each child's results. Latest start first by default, `?sort=startAt` for the earliest; `?page=` as
everywhere. The list refreshes every minute (statuses move with time). Keys: `childExams(userId, studentId,
page, sort)`, `examSchedule(userId, page, sort)`.

**Reused** from `exams` (its public API now also exports `QuestionScores`, `EXAM_SORTS` and
`StudentExamOutcome`): `useExamWhen`, `ExamStatusBadge`, `formatExamScore`, and the exam wording.
`ChildHistory` no longer requires an `id` on its items (an exam outcome has none of its own).

**Not offered:** the exam's questions, examiners or target groups (not given to a Parent); a reminder for an
upcoming exam (notifications are not decided yet).

## 49. Reports for the Parent (Parent phase 7)

A new page `/parent/reports` ("Reports" in the sidebar, `PARENT_AREA_ROUTES.REPORTS`) shows the Parent's own
report, and `/parent/reports/children/:studentId` (`childReport(id)`) one child's report, opened from the
Parent report and from the child's page ("View report").

| Report                  | Endpoint                                                | Files           |
| ----------------------- | ------------------------------------------------------- | --------------- |
| The Parent's own report | `GET /reports/parent` (no `parentId`: the caller's own) | `/csv`, `/xlsx` |
| One child's report      | `GET /reports/student` (`studentId`: an own child only) | `/csv`, `/xlsx` |

**As the API gives them.** The period is one of the documented four (this month, the default; last month;
all time; custom dates in Africa/Cairo, both required, checked with `periodProblem` before anything is read),
kept in the address (`period`, `from`, `to`, the names the School Manager's reports use) with `page`. The
Parent report pages its CHILDREN (`page`, `pageSize=20`; `parent.children` lists them all) and gives each
child's complete student report; a child's report pages its EXAMS. Both show what the API covered and when
it produced the report. A Parent never receives the subscriptions section, so none is shown. The student
report carries the school's NAME (`student.schoolName`): the only place a Parent sees it. A student who is not
the caller's child is `403 REPORT_SCOPE_FORBIDDEN`, shown as a report that could not be produced (with the
API's message), never as an empty one. The files are the same report, complete (no page), through
`ExportButtons`.

**Reused** from `reports`: `reportsApi.parent` / `.student`, `StudentSections`, `ExportButtons`,
`ReportSection`, `ReportHint`, `ReportSkeleton`, `formatBusinessDate`, `periodProblem` and the report wording.
**New in `reports`:** `PeriodFields` (the four periods as one row of choices and the two dates for CUSTOM),
exported for the Parent area; the School Manager's `ReportFiltersBar` has the same period controls inline and
could use it (not changed in this phase). Keys: `report(userId, 'parent' | 'student', query)`.

**Not offered:** the ATTENDANCE, MEMORIZATION, REVISION and EVALUATION reports on their own (open to a
Parent for their children): the API documents each child's first four sections as exactly those reports for
that child, so they add one table across children and their files only. They can be added on request.

## 50. Notifications: live (Socket.IO), in-app and Web Push (every role)

Swagger tag "Notifications": authentication only, no role or permission. Notifications belong to the
ACCOUNT, not to a device: every device of the account sees the same ones, and read, delete and clear act on
all of them. Feature `features/notifications`; nothing imports it but the app.

| Use                                | Endpoint                                                         |
| ---------------------------------- | ---------------------------------------------------------------- |
| The list (pages, newest first)     | `GET /notifications` (`sort=-createdAt`, `filter[unread]=true`)  |
| The unread count                   | `GET /notifications/unread-count` (cheap to poll)                |
| Mark one / all as read             | `POST /notifications/{id}/read`, `POST /notifications/read-all`  |
| Delete one / clear all (permanent) | `DELETE /notifications/{id}`, `DELETE /notifications`            |
| The VAPID public key               | `GET /notifications/push/public-key` (`422 PUSH_NOT_CONFIGURED`) |
| The account's subscribed browsers  | `GET /notifications/push-subscriptions` (ids and times only)     |
| Register / remove this browser     | `POST /notifications/push-subscriptions`, `POST …/unsubscribe`   |

**Where it shows.** A bell in the app shell's header for every role with an area: the unread count (live,
see below; read again when the tab comes back into view; `99+` above 99) and, when opened, the latest six
with "mark as read" and "mark all as read" and a link to the page. The page `/notifications`
(`SHARED_ROUTES.NOTIFICATIONS`) is a route of its own in `route-config.ts`: a ready session in the shared
`AppShell`, no role guard, so it is open to every role, including those without an area (Main administrator,
Region manager, Subscription collector), who reach it from the account menu ("Notifications" in
`AccountChip`). It lists all or unread only (`?filter=unread`), a page at a time (`?page=`), each marked read
or deleted, all marked read, or all cleared after a confirmation that says it is permanent.

**As the API gives them.** Title and text are shown as the API rendered them when they were created (the
account's language then, else Arabic: `dir="auto"`), never rewritten. `type` is an open list: the two kinds
the API names (`EXAM_RESULT_RECORDED`, `GROUP_STUDENT_MOVED`) get an icon, any other the bell. `data` is
documented only as "ids/parameters of the producing module", with no keys per type, so a notification does
not link anywhere yet (a later decision with the backend). No optimistic update: after every change, the
count and every list are read again. Keys start with the account's id (`['notifications', userId, …]`).

**Live (Socket.IO).** The backend's report for Module 31 (backend 0.78.2) documents the live channel that
OpenAPI cannot describe: Socket.IO 4 on the API's ORIGIN (not under `/api/v1`), path `/socket.io`
(`VITE_SOCKET_IO_PATH`), the access token in the handshake's `auth.token` (a function, so every
reconnection carries the latest token; never in the URL). The server puts the connection in the account's
room; the client sends nothing. `NotificationsRealtime`, mounted once in `RootLayout` (every page, every role,
including those without an area), keeps ONE connection while the session is ready, across navigation between
areas (`services/realtime.ts`, `hooks/useRealtimeConnection.ts`). `VITE_REALTIME_ENABLED=false` turns it off
(the e2e build does: its API is mocked over REST only).

| Event              | Payload                                  | What the client does                                                                                                                  |
| ------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `notification:new` | an item of `GET /notifications` (saved)  | at the top of the cached first pages, once (by `id`); unread count +1 when unread; later pages marked stale; a toast (title and text) |
| `connection:ready` | `{ serverTime }`, after every connection | the count and every list are read again (catch up on anything missed)                                                                 |

The REST API stays the source of truth; a payload not shaped like a notification is ignored. Connection
errors: `AUTHENTICATION_FAILED` renews the session once (`refreshSession`) and connects again;
`AUTHENTICATION_REQUIRED` and `PASSWORD_CHANGE_REQUIRED` are never retried; network drops are Socket.IO's own
retries. A connection the SERVER closed (`io server disconnect`: logout elsewhere, session ended; Socket.IO does
not reconnect then) is renewed and reopened while a session remains (at most every 30 s); when the session is
over, the refresh fails, the app signs out and the channel stays closed. Reading and deleting on ANOTHER device
have no event, so the count is still polled: every 5 minutes while connected, every minute without the channel
(`useRealtimeStore`). Notifications arrive within about 0–5 s (the backend's outbox); a device that received
one on the socket gets no Web Push for it (the backend de-duplicates).

**Web Push.** `public/sw.js` (served at the root, scope `/`) handles pushes only: no caching, no request
handling. The state on the page: not supported (no service worker / Push API), needs https, not available
(`PUSH_NOT_CONFIGURED`; in-app notifications still work), blocked in the browser, on or off. "On" means this
browser holds a subscription AND the server lists one for this very sign-in (`isCurrentSession`). Turning on
asks the browser's permission, subscribes with the server's key (a subscription made with another key is
replaced) and registers it; turning off removes it from the server and from the browser. The page lists the
account's subscribed browsers (since when, last delivered). Codes in our words: `PUSH_NOT_CONFIGURED`,
`PUSH_SUBSCRIPTION_LIMIT_REACHED`, `INVALID_PUSH_SUBSCRIPTION`.

**Sign-in and sign-out.** A subscription belongs to the sign-in that created it and ends with it. Before a
deliberate sign-out, while the token is valid, the live channel is closed and this browser is removed from
the account (the API asks to "call it before logging out"). For that, `auth` gained a small hook, `onBeforeSignOut(task)`: tasks run before
`/auth/logout` and `/auth/logout-all`, best effort, bounded to 3 seconds, never keeping anyone signed in; the
app registers the notifications task at startup (`releasePushOnSignOut()` in `App.tsx`). The browser keeps its
subscription and `qsms.push` (`STORAGE_KEYS.PUSH`) records which account turned push on: when the SAME account
signs in again, the subscription is registered for the new sign-in automatically (once per page load);
another account signing in on this browser never receives pushes without turning them on itself.

**The push message.** Its shape is not in the API contract. The service worker reads it defensively: a JSON
object's `title` and `body` (the fields of `Notification`) are shown as given, `id` (when present) as the tag
so a repeat replaces it; anything else shows a generic "New notification" in the browser's language. Either
way the open pages are told to read the notifications again at once, and a click opens `/notifications`.
**To confirm with the backend:** the push payload (and, for links, the `data` keys per type).

**Deployment.** The reverse proxy must allow the WebSocket upgrade on `/socket.io` (`Upgrade` and
`Connection: upgrade` headers; without it Socket.IO falls back to long polling), and the API's CORS origins
must include the app's. Several API instances need sticky sessions and a shared adapter (backend side). Web
Push needs https (or localhost). `sw.js` must be served from the site root with
`Content-Type: text/javascript` and should not be cached long (e.g. `Cache-Control: no-cache`), so updates
reach browsers. On iPhone and iPad, Safari offers Web Push only to an app added to the Home Screen, which needs
a web app manifest the project does not have yet; there the page says the browser is not supported.

**Tests.** `socket.io-client` is mocked for every test (`tests/setup/fake-socket.ts`, registered in
`vitest.setup.ts`): no network; a test drives the FakeSocket as the server would (accept, `connection:ready`,
`notification:new`, errors, server-closed). The fake API answers `GET /notifications/unread-count` with 0
unless a test gives its own (the bell is on every shell page). `tests/setup/notification-fixtures.ts` installs a fake Web Push browser (secure
origin, Notification, service worker, PushManager) for the push flows.

## 51. API 0.80–0.83: student gender, account corrections, substitutes and exam approval

**Students (0.80.0 / 0.81.0).** `Student.gender` is `MALE | FEMALE`, required when registering
(`GenderChoice`, never preselected) and `null` only for a student registered before it was recorded: the
student's page then invites the manager to set it. `PATCH /students/{id}` also corrects the gender and the
National ID; a new National ID needs a `reason` (checked by `makeUpdateStudentSchema` against the stored one,
then by the API: `STUDENT_NATIONAL_ID_REASON_REQUIRED`, `STUDENT_NATIONAL_ID_CONFLICT`). The history shows
gender and National ID changes. The Excel import preview shows the gender read from the sheet
(`studentGender` column).

**Teacher and Parent accounts (0.81.0).** `PATCH /teachers/{id}` and `PATCH /parents/{id}` correct the
name and phone of the login ACCOUNT through one dialog, `EditAccountDialog` (`auth`): only what changed is
sent, a new phone is announced as the new sign-in number (every session ends), and the API's refusals for an
account with another role or shared with other schools (`*_ACCOUNT_PRIVILEGED`, `*_ACCOUNT_SHARED`) are shown
as given. `POST /teachers|parents/{id}/reset-password` issues a temporary password of 8 digits that the API
returns ONCE: `TemporaryPasswordDialog` (shared) says what happens first, then shows it large with a copy
action. It lives only in the mutation and is dropped when the dialog closes; nothing stores it.

**Substitute teacher (0.82.0).** `ClassSession.substituteTeacherId` and `SessionAttendance.substituteTeacherId`
name the Teacher a School Manager assigned to ONE session. On the manager's session page the attendance
"Teacher" card shows the substitute or offers to assign one (`POST /attendance/sessions/{id}/substitute`,
the group's Teacher recorded ABSENT) and to remove them (`…/substitute/remove`, recorded PRESENT). Both are
offered from 15 minutes before the start until 30 minutes after the scheduled end, never for a cancelled
session (`substituteWindow`); the API decides again. In the Teacher area, `sessionRoleOf` tells the
group's Teacher, the substitute and the replaced Teacher apart: the substitute records the session without
checking in (`ATTENDANCE_SUBSTITUTE_CHECK_IN_NOT_NEEDED`), the replaced Teacher reads that someone else covers
it, and the day's list marks the sessions the caller covers.

**Exams (0.83.0).** `POST /exams/{id}/results` requires, for every question, `hiddenErrors` (لحن خفي),
`clearErrors` (لحن جلي) and `prompts` (استفتاح), whole numbers 0–1000: the examiner's form has a − / +
counter for each, starting at 0. Results carry `questions` (score and counters) and `errorTotals`; a result
recorded before 0.83.0 has null counters and is shown as scores only. The School Manager approves the WHOLE
exam's results once it COMPLETED or ENDED (`POST /exams/{id}/approve-results`, `resultsApprovedAt`): until
then a Parent's `GET /exams/students/{id}` gives `result: null` for an EXAMINED outcome, shown as "Examined"
(never as absent), and the exam schedule says whether results are out.

**Session window.** Since 0.82.0 the API accepts a session's records until 30 minutes after its scheduled
end (it said "until it ends" before). The Teacher area still writes only while a session is OPEN or
IN_PROGRESS, so this grace period is not offered there yet (see the open question in the delivery notes).

## 52. Smart GPS Guards: the location is watched until it is precise enough

`useGeolocation` (public-creation; used by `GpsField` and, through `useGpsAction`, by every Smart Guard
action of the Teacher area) no longer takes ONE reading with `getCurrentPosition`. A device idle for hours
often answers first with a coarse fix, so `locate()` starts `watchPosition` (`enableHighAccuracy: true`,
`maximumAge: 0`, `timeout` `GPS_ACQUISITION_TIMEOUT_MS`) and follows the readings:

- the most precise reading is kept, and never replaced by a less precise one;
- as soon as it is within `MAX_GPS_ACCURACY_METERS` (20 m, unchanged) it is handed over, in the same
  `Gps` shape as before (`latitude`, `longitude`, `accuracyMeters`), and the watch stops;
- after `GPS_ACQUISITION_TIMEOUT_MS` (60 seconds since §63) without such a reading the watch stops with
  `inaccurate` (with the best accuracy reached) or `timeout` (no reading at all). An imprecise reading is
  never handed over or sent; the user tries again from the same screen.

Errors: `denied` (permission refused; when the Permissions API already says "denied", no watch starts and
no prompt is shown), `unavailable` (no position at all: location services off or no signal; after a first
reading a passing loss of signal only waits for the window to end), `timeout`, `inaccurate`, plus
`unsupported` and `insecure` as before. One acquisition at a time: `locate()` returns false while one runs.
Every watch and its timer are cleared on success, failure, timeout, `cancel()` and unmount, and callbacks
of a finished acquisition are ignored.

While acquiring, `GpsAcquisitionStatus` shows the progress: waiting for the first reading, then the best
accuracy so far against the 20 m needed (with a bar), and "Stop". `GpsProblemAlert` shows it for the
Teacher's actions (`acquisition` from `useGpsAction`) and the reason afterwards. Tests fake the device with
`tests/setup/fake-geolocation.ts` (`installGeolocation`, `answerEveryWatch`); the API contract is unchanged.

## 53. Brand identity and the landing page (public, `/`)

**Brand.** The identity is documented in [BRAND.md](./BRAND.md): the mark (a halqa, a nuqta and a qalam
stroke that make a Q), the wordmark, colours, type and usage. Its geometry is defined once in
`components/shared/brand-geometry.ts`; `QsmsMark` and `QsmsWordmark` (`components/shared/QsmsLogo.tsx`)
draw it, and the SVG files in `public/brand/` plus `public/favicon.svg` and `public/apple-touch-icon.png`
are generated from the same values. `BrandMark` (auth shell, app shell) now shows the new mark; its API is
unchanged. Brand tokens are added to `styles/theme.css` (`--binding`, `--binding-deep`,
`--binding-foreground`, `--gilt`, `--gilt-deep`, `--vellum`, `--vellum-shade`, `--vellum-ink`, `--lapis`):
constant materials, the same in both themes.

**Routing.** `features/landing` registers one index route. In `route-config.ts`, `/` is a pathless layout
route (`HomeRedirect`) whose child is that index: a signed-out visitor sees the landing page; a signed-in
user is still sent on to their auth step or role home, exactly as before. The page is a lazy chunk; no API
is called. The landing page sets `document.title` while it is shown.

**The hero: the Madinah Mushaf.** `MushafHero` holds the promise, the way to join (WhatsApp, a call)
and the Mushaf (`MushafBook`). The pages are the **real printed pages** of the Madinah Mushaf (King Fahd
Glorious Quran Printing Complex, Hafs, 1441 AH), page images shown untouched (laid on vellum with
`multiply` and a paper grain; nothing is drawn over the text). Al-Baqarah 2:121 is on page 19
(2:120–126), so the book opens on the spread 19 | 20 (the odd page on the right, read first). Only pages
15–24 (`PAGE_WINDOW`) are ever requested: the opening needs 16–20, then the spreads either side of the
current one are preloaded (`useMushafPages`, decoded before use, one request per page per load). URL:
`VITE_MUSHAF_PAGES_URL` (`{page}` → `019`), default `/mushaf/pages/{page}.webp`, installed by
`npm run assets:landing` (`scripts/fetch-landing-assets.mjs`; see `public/mushaf/README.md`).

**The book.** CSS 3D, laid out physically (`dir="ltr"`: a Mushaf is bound on the right). Static pages
show what lies under the leaves; a leaf is mounted only while it turns. A paper leaf is a chain of 12
strips hinged one inside the next (`MushafLeaf`, `utils/page-curl`): the free edge leads while the page
lifts and trails as it falls, each strip shades with its tilt, and the page beneath takes a cast
shadow. The cover is a rigid board. Frames are written straight to the DOM by `utils/animate`
(`requestAnimationFrame`, transforms and opacity only); React renders once per turn. Sequence: the book
rises closed (`mushaf-rise`), glides from closed-centred to spine-centred while the cover turns, two
leaves riffle (16|17, 18|19) and it lies open on page 19 — then `onOpened` starts the recitation.
Interaction: next/previous page (buttons, a drag on the page, within 15–24), replay the opening; on
phones (< 640 px) the frame is one page wide and the camera moves in on the right page after opening
("show both pages" toggles). Reduced motion: the book is shown open at once and turns are instant. If
the opening spread cannot be loaded (not installed, 404, 8 s timeout) the Mushaf stays closed, the ayah
stays beneath it, and a development warning names the install command. Leaves stay a hair above the
pages (`translateZ` ≤ 2 px): more would show under the perspective. Opacity is animated on 2D wrappers
only, never on the `preserve-3d` stage. The ayah is also given as Arabic text under the book (with
the recitation's glow); it is a caption, not a page.

**The recitation.** Sheikh Abdul Basit Abdus Samad, murattal: the ayah's own file
(EveryAyah `Abdul_Basit_Murattal_192kbps/002121.mp3`, `-- --mujawwad` for his mujawwad), so there is no
cut and no timestamp. `VITE_RECITATION_URL`, default `/audio/al-baqarah-121-abdul-basit-murattal.mp3`
(self-hosted; installed by the same script). `useRecitation` creates ONE `Audio`, downloads nothing
before the first attempt, and `autoplay()` is tried once per page load, when the book reaches page 19
(never on re-render, re-mount or a return to the page). A refusal (`NotAllowedError`) shows "Listen to
the ayah"; then pause/resume, mute (`aria-pressed`), replay; a missing file shows "The recitation isn't
available right now." **Licensing:** the KFGQPC grant covers the pages; EveryAyah publishes no licence
for the recording, so its use must be confirmed before a commercial launch (BRAND.md → Quran assets).

**Joining: contact, not self-registration.** Organizations are created by the QSMS team. The landing
page has no link to `/register/organization`: the hero, the header ("Contact"), the closing section
(`ContactSection`, `#contact`) and the footer offer WhatsApp (`https://wa.me/201030150397` with a
prefilled message in the interface language) and a call (`tel:+201030150397`, shown `01030150397`,
left to right). The sign-in page's "Register an organization" link now reads "New organization? Contact
us" and opens `/#contact`. Unchanged: the `/register/organization` route and page, the
`public-creation` feature, and the signed-in account page's link: whether the route should also be
closed to the public is a product decision still open. Submitting a school to an existing organization stays public.

**The story.** Why QSMS exists; "Circles within circles" (the halqa rings, from the organization to the
ayah; sticky diagram on large screens with the level in the middle of the viewport lit by
`useActiveSection`, a small diagram per level below `lg`); "One session, start to finish" (an ordered
list: check-in, attendance, memorization, revision and evaluation, next assignment); "Numbers as they were
recorded" (principles and access); Arabic and English (with the real `PreferenceControls`); the closing
call. Every capability named is one this document describes (§17–§52); there are no statistics,
testimonials or customer names.

**Copy.** Namespace `landing` (`locales/{en,ar}/landing.json`), Arabic written as primary copy.

**Tests.** `src/features/landing/utils/page-curl.test.ts` (the leaf's shape); `tests/integration/landing.test.tsx`
(the page at `/` with contact and no self-registration, the book open on page 19 and the ayah text, next
and previous within the window, the closed book when pages are missing, blocked autoplay → listen →
mute/pause/replay, one autoplay attempt per page load, unavailable audio, Arabic, the sign-in page's
contact link, a signed-in user sent on; images and reduced motion are simulated);
`tests/integration/router.test.tsx`; `tests/e2e/landing.spec.ts` (the opening and a turn on the three
projects with stand-in page images, contact links, unavailable audio, RTL, reduced motion);
`tests/e2e/auth.spec.ts` reaches sign-in from the landing page.

## 54. API 0.84–0.85: one recitation endpoint per session, and a readable audit log

**Memorization and revision of a session (0.85.0).** `GET /memorization/sessions/{id}`,
`GET /revision/sessions/{id}` and their `POST …/records` and `POST …/assignments` no longer exist. A
session's recitation is now one resource:

| Action                    | Endpoint                                                                        | Notes                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Read                      | `GET /recitation/sessions/{id}` → `{ sessionId, memorization, revision }`       | each part is exactly the former `SessionMemorization` / `SessionRevision`                 |
| Record                    | `POST /recitation/sessions/{id}/records` `{ gps, memorization?, revision? }`    | ONE GPS reading; at least one part; each part keeps its module's rules (1–200); all or nothing |
| Next session's assignment | `POST /recitation/sessions/{id}/assignments` `{ memorization?: [], revision?: [] }` | each item is the former body `{ studentId?, range }`; at least one in total; all or nothing |

Unchanged, per item: `PUT /memorization|revision/records/{id}` (correct),
`PUT /memorization|revision/assignments/{id}` and `POST …/{id}/cancel`, `GET /memorization|revision/ayahs`
and the students' histories. The types in `academics` did not change (`SessionStudy`, `StudyAssignment`,
`StudyRecord`); `SessionRecitation` is added.

- **One read, one cache entry.** `teacherWorkspaceKeys.recitation(school, group, session)` replaces the
  separate `memorization` / `revision` keys. `hooks/useSessionRecitation.ts` owns the query, the
  refresh after a write and the refusal policy (the codes of both modules: the session, the study or the
  roster is read again). The memorization, revision and evaluations sections of a session page share
  that one request (before: up to four), and so always show the same moment. The School Manager's
  read-only tabs do the same
  (`academicKeys.sessionRecitation`, `useSessionStudy(kind, …)` selects).
- **Writes.** See §55: the Teacher's memorization and revision are one tab, and both kinds are recorded
  in one request and assigned in one request. `RECITATION_NOTHING_TO_SAVE` has a message (the tab never
  sends an empty request).

**Readable audit records (0.84.0).** `AuditRecord` gains `eventType`, `language`, `actionLabel`,
`moduleLabel`, `entityTypeLabel`, `description` (one sentence: who did what to whom, with names) and
`beforeDetails` / `afterDetails` (each key with its label and `displayValue`: a current name for an id, a
label for a fixed value). They are written in the request's `Accept-Language`; the stable values
(`action`, `module`, `entityType`, `before`, `after`) are unchanged.

- **Language.** Every audit query key carries the interface language, and the request sends that same
  language explicitly (`Accept-Language`), so a page read in one language is never shown in the other; a
  language switch reads the page again (the previous page is kept as a placeholder only within the same
  scope and language). Text written by the API carries `lang={record.language}`.
- **Organization log, school timeline, dashboard.** Each entry leads with the API's `description`.
  `ActionBadge` shows `actionLabel` (tone from `action`); `EntityTypeLabel` prefers `entityTypeLabel`,
  then the 0.74.0 `{ ar, en }` name, then the stored type. The dashboard's own action and record-type
  translations are removed.
- **Details.** The dialog opens on the sentence, then when, by whom, the action, the area (`moduleLabel`),
  the record and its organization and school. **Changes** (`AuditChanges`, `utils/audit-changes.ts`)
  pairs `beforeDetails` and `afterDetails` field by field (the new state's order, then fields only the old
  state had) and says which changed (values compared as JSON, not by reference); a creation shows its
  recorded values only, an event with neither says so. On narrow screens each field stacks its before
  and after. **Technical details** (closed by default, a disclosure button) keep what the system stored:
  event, stored type, record id, stored area, IP address, device and the raw `before` / `after`.
- **Tests.** `tests/setup/audit-fixtures.ts` writes the readable fields the way the server does, in the
  request's language (`FakeRequest.language` now records `Accept-Language`). Integration tests cover the
  sentence, the field-by-field changes, the technical details, Arabic, and reading again after a
  language switch; `utils/audit-changes.test.ts` covers the pairing.

## 55. The Teacher's memorization and revision: one tab, saved together (Swagger 0.85.0)

The session page's `memorization` and `revision` tabs are replaced by one tab, `?tab=recitation`
("Memorization and revision"); links to `?tab=memorization` or `?tab=revision` open it. It is read once
(`GET /recitation/sessions/{id}`, §54) and shows (`SessionRecitationSection`):

- **Scheduled for this session** (GROUP-mode groups): the shared memorization and revision side by side.
- **Recorded in this session** (`RecitationSheet`): one row per student (members, then former members with
  a record) with two lanes, memorization and revision. Each lane shows what was assigned, the records (with
  the API's `matchesAssignment`), and what the Teacher **stages**: "As assigned" (the assignment resent as it
  was entered) or another range from the dialog (shown in words, `RangeSummary`, removable). Everything
  staged, of both kinds and every student, is saved by ONE button in ONE request
  (`POST /recitation/sessions/{id}/records`) with ONE GPS reading; all or nothing, so a refusal keeps the
  whole draft and shows the API's message. At most 200 records per kind.
- **Set for the next session** (`NextRecitationPanel`): per target (the whole group, or each student of an
  INDIVIDUAL group) a memorization lane and a revision lane. New assignments are staged and saved together
  (`POST /recitation/sessions/{id}/assignments`, no GPS); a student who did not fulfil their assignment
  starts from it in full. An existing assignment is changed or cancelled on its own
  (`PUT /memorization|revision/assignments/{id}`, `POST …/cancel`).

**When** (`utils/recitation.ts`, `recitationWindow`, by status and SCHEDULED end):

| Write                         | Allowed                                                              |
| ----------------------------- | -------------------------------------------------------------------- |
| Record (staged, then saved)   | OPEN or IN_PROGRESS: from 15 minutes before the start to the end     |
| Correct a record (at once)    | until 30 minutes after the scheduled end (`*_CORRECTION_WINDOW_CLOSED`) |
| Next session's assignments    | IN_PROGRESS only                                                     |

A cancelled session allows nothing. The notes above the sheet say until when each is possible; the
recitation is refreshed every minute while records or corrections are possible. The "Set for the next
session" part says again, in itself, why nothing can be set yet: while the session is OPEN, from what
time (its start; the session is read again every minute, so the part opens by itself), and once it is
COMPLETED, that it is too late.

**Code.** `StudyKit` keeps what differs per kind: the range form, `requestOf`, `RangeSummary` and the
per-item writes (correct, change, cancel); reading and the two combined writes are shared
(`hooks/useSessionRecitation.ts`: `useSessionRecitation`, `useRecordRecitation`,
`useDefineRecitationAssignments`). The draft is plain data (`RecitationDraft`, `withStaged`,
`recordRequest`, `assignmentsRequest`), unit-tested in `utils/recitation.test.ts`. Removed:
`SessionStudySection`, `StudyRecordsSheet`, `NextAssignmentPanel`, `studyRows`, and the per-kind read,
record and define hooks.

**Tests.** `tests/integration/teacher-recitation.test.tsx` replaces `teacher-memorization.test.tsx` and
`teacher-revision.test.tsx` (both kinds saved in one request, staged ranges, refusals, corrections and
their 30-minute window, the next session's assignments, the read-only states, the former tab links,
Arabic); `tests/e2e/teacher-recitation.spec.ts` replaces `teacher-memorization.spec.ts` and
`teacher-revision.spec.ts`.

**Evaluations' window** followed later (§60): scores are recorded and modified until 30 minutes after the end.

## 56. API 0.86–0.88: searching people, and a parent registered with their child

**Search (0.86.0).** The lists of the school's parents, teachers and students search on the server
(`search`, at most 100 characters). Parents and teachers match a name or at least three digits of the
phone; students match a name only, and a word may be matched in part. Every typed word must appear, the
Arabic letter variants count as one, and the total counts the matches only. `ListSearchField`
(`components/shared`) waits 350 ms after typing (Enter searches at once), offers "Clear the search", and
keeps the text in the URL as `q`, which resets the page. The API receives `search` only when it is not
empty. When nothing matches, the page says so and offers to clear the search (students: the filters).

Not switched to server search: the pickers (teacher, student, parent) that load every page and filter on
the device, `GET /teachers/organizations/{id}` (the reports picker), `/students/mine` and
`/students/parents/{id}`.

**Registering a student (0.88.0).** `POST /parents` is gone: a parent is created with their first child.
`POST /students` takes the student's four-part name (the student's own name followed by the parent's
three-part name), the National ID, the gender, the join date, `parentPhone` and, for a new parent only,
`villageName`. The answer (`StudentRegistration`) says whether a parent account was created
(`parentAccountCreated`; its first password is the phone's last four digits, changed at the first
sign-in) and whether an existing parent was linked to this school (`parentLinkedToSchool`). The student's
page shows that outcome once, from the navigation state.

The form asks for the request body's fields and nothing else, in its order: the full name (one field,
four parts), the National ID, the gender, an optional join date, the Parent's phone and an optional
village (used by the API only for a new Parent). The client does not look the Parent up and does not count
name parts, since a compound name such as «عبد الله» or «صلاح الدين» is one part: the API finds, links or
creates the Parent by the phone and checks the name, and its refusal is shown under the field it concerns
(`REGISTER_CODE_FIELDS`, named as in the body: `STUDENT_NAME_NOT_FOUR_PARTS`, `INVALID_PARENT_NAME`,
`PARENT_IDENTITY_CONFLICT` on `fullName`; the other `PARENT_*` codes on `parentPhone`). Refusals that
concern a parent refresh the school's parents.

Removed: `RegisterParentPage`, `useRegisterParent`, `registerParentSchema`, `PARENT_NEW`. The former
`/school/parents/new` redirects to `/school/students/new`; the parents list's action registers a student.
`?parent=` (from a parent's page) fills that parent's phone.

**Tests.** `students.test.tsx` (registration: exactly the body's fields, compound names kept whole, a new
parent, a parent linked from another school, `?parent=`, validation, refusals on their fields, the
redirect; list search), `parents.test.tsx` and `teachers.test.tsx` (search, URL, no match), and
`tests/e2e/people.spec.ts` (the registration form's fields, without horizontal overflow).

## 57. An exam result, recorded question by question

The examiner records one student's result one question at a time instead of every question at once. The
dialog keeps the same request (`POST /exams/{id}/results`: every score and every question's three
counters, in order, with one GPS reading); only the way it is filled changes.

- **A question per step.** The open question shows its score (a large field, "Full mark" sets the
  maximum) and its own counters (hidden errors, clear errors, prompts; − / + or typed, from 0 to 1000).
  "Next question" (or Enter) goes on only when this question is valid; otherwise it stays open with its
  problems shown and the first one focused.
- **Going back.** "Previous" and the question markers open any question already reached, without
  checking; what was typed is kept. A question left forward with a problem is marked "to correct".
- **The review.** After the last question: the total (a preview: the API keeps the real one), the
  counters' totals, every question with its score and counters and a way back to it, and the warning
  that a saved result is final. "Save the result" checks every question again and, if one was broken
  after it was left, opens it instead of sending.
- **Layout.** The question markers scroll sideways (an exam has up to 200 questions) and keep the open
  one in view; the running total stays above the question. On a phone the counters stack and Previous /
  Next share one row. Each step opens with its first control focused; the arrows follow the reading
  direction.

**Code.** The steps are plain data in `utils/exam-result-steps.ts` (`startResultSteps`, `nextStep`,
`previousStep`, `goToStep`, `finishSteps`, `questionProblems`, `questionState`), unit-tested in
`exam-result-steps.test.ts`. `ExamResultDialog` holds them for the student being examined (a new student
starts a new draft). `validateExamScores` and `validateErrorCounts` were removed: each question is checked
on its own.

**Tests.** `tests/integration/teacher-exams.test.tsx` (the steps, going back, the review, the checks per
question, the API's refusal) and `tests/e2e/teacher-exams.spec.ts` (Enter goes on, the focus, no
horizontal overflow).

## 58. An exam's groups on their own pages, and recording results on a phone

**Two pages.** `/teacher/exams/{examId}` shows what the exam is, when results can be recorded, and its
target groups as links, each with how many of its students are examined (a bar, "N left" or "All
examined"). A group opens on its own page, `/teacher/exams/{examId}/groups/{groupId}`
(`TEACHER_AREA_ROUTES.examGroup`; crumb "Group"): a link back to the exam, the group's name, its progress
(examined / total, a `progressbar`), the recording note, and its students not examined yet. The former
address of a group (`?group=`) opens that page. A group that is not one of the exam's targets is not shown
("This group is not in this exam", back to the exam). Both pages share `AssignedExamGate` (the exam the
Teacher is CURRENTLY an examiner of, or "not available") and `ExamRecordingNote`.

**On a phone.** While results can be recorded, a whole student row opens the student's result (at least
64 px high, with the name's first letter as a marker). The result dialog takes the whole screen on a
phone (`Dialog`'s `fullScreenOnPhone`: full height, square corners, a footer above the home indicator
through `env(safe-area-inset-bottom)`, narrower margins); it stays a centred dialog from `sm` up. The score
field asks the keyboard for "Next" (`enterKeyHint`), "Done" on the last question.

**Tests.** `tests/integration/teacher-exams.test.tsx` (the groups as links with their progress, the group
page, its former address, a group that is not a target, recording from the group page) and
`tests/e2e/teacher-exams.spec.ts` (the group page, the dialog covering a phone's screen, both directions,
no horizontal overflow).

## 59. Evaluations: one student's fields at a time

The Teacher's evaluation sheet (`EvaluationSheet`) lists the session's students without their fields, to
keep the list easy to read. A student who can be evaluated now (`rowAccess` other than `read`) is a button
(`aria-expanded`); tapping it opens their score fields and note, focused on the first score, and closes any
other student's. "Next student" opens the next student who can be evaluated, "Done" closes the last one.
What is typed stays in the draft while a student is closed, and a closed row says "Not saved" or, once a
save found a problem, "To correct"; saving with something to correct opens the first such student. A
successful save closes the open student. Students who cannot be written (absent, nothing to evaluate,
former members, or past the evaluation window) are not buttons: they show their saved scores, as before.
On a phone the four scores sit two by two. The request, its checks and its window are unchanged.

**Tests.** `tests/integration/teacher-evaluations.test.tsx` (each test opens the student first; a new test
for the fields hidden until tapped, Next student, Done, the draft kept, and the save opening the student
to correct) and `tests/e2e/teacher-evaluations.spec.ts` (no field before a tap, the focus on the first
score, both directions).

## 60. API 0.88.2–0.90.0: "as assigned" with the evaluation, no range direction, the evaluation window

**Evaluation window (Swagger: from 15 minutes before the start through 30 minutes after the scheduled
end the Teacher records and may modify scores).** `EVALUATION_GRACE_MS` is 30 minutes and a saved
evaluation can be changed in it too (`rowAccess`: `modify` in `open` and `grace`). `grace` stays its own
phase because a recitation can no longer be recorded then; the notes say until when scores can be saved.

**"As assigned" with the evaluation (0.90.0).** `POST /evaluations/sessions/{id}/records` takes, per
student, `memorizationAsAssigned` / `revisionAsAssigned`: the server records the recitation with the
ACTIVE assignment's own range (`matchesAssignment = true`) in the same transaction and with the same GPS
reading; the result carries `memorizationRecord` / `revisionRecord` and `RECORDED | ALREADY_RECORDED`.

- `evaluationRows` gives each row `recitation` per kind (`AsAssignedState`): `none` (no ACTIVE assignment
  of that kind for the student: the API would refuse, `EVALUATION_NO_ASSIGNMENT_TO_RECORD`), `done` (a
  record of the session already fulfils it) or `open`. It reads the session's recitation the section
  already loads (`GET /recitation/sessions/{id}`).
- In a student's opened fields, "Recitation" offers "Recited the memorization / revision as assigned" for
  each kind that is `open`, until the session's scheduled END (`canRecordAsAssigned`; Modules 27 / 28
  close then); a fulfilled one says so instead. Nothing is shown for a kind without an assignment.
- The tick is part of the draft (`EvaluationEntry.asAssigned`) and goes with the write: with a new
  evaluation (which still needs every score), or alone on a saved one, whose saved scores are then sent
  again (the API answers UNCHANGED) so that the request carries the student.
- After a save with a tick, the session's recitation is read again; `EVALUATION_NO_ASSIGNMENT_TO_RECORD`
  reads it again too. The toast adds how many recitations were recorded.

**No range direction (0.89.0).** A memorization or revision range no longer needs `direction`: the API
uses the group's progression and ignores a sent one (backward = the surahs in reverse order, each surah
read from its first ayah). The range forms no longer offer a direction: the draft always takes the group's
(`draftFromRevisionRange`, `MemorizationRangeForm`), and `GroupDirection` says which it is (and what
backward means). The request types still carry it, as the group's.

**Excel import (0.88.2).** The template has no parent name column (the four-part student name carries
it): `parentName` is gone from `ImportColumn` and the column labels; "Student name (four parts)".

**Tests.** `evaluation-draft.test.ts` (the 30-minute window, the recitation states, when a tick can be
sent, a tick alone on a saved evaluation, the outcomes), `revision.test.ts` (the group's direction), and
`tests/integration/teacher-evaluations.test.tsx` (as assigned in the same request and shown done
afterwards, a tick alone on a saved evaluation, the refusal, not offered after the end; the window).


## 61. The recitation tab by group mode; "as assigned" only with the evaluation

**"As assigned" moved.** The recitation tab no longer offers the "As assigned" checkbox: a student's
recitation as assigned is ticked with their evaluation (§60, one request with the scores). In an
INDIVIDUAL group, "Another range" still opens on the student's own assignment, so adding it unchanged
records it as assigned too.

**A collective (GROUP-mode) group** shows the group's part only: what is scheduled for this session
(`Scheduled`, the shared memorization and revision), a note that each student's recitation is recorded
with their evaluation (with a link to `?tab=evaluations`), and the next session's assignments for the
whole group (`NextRecitationPanel`). There is no sheet per student (`RecitationSheet` is not shown), so
no records are listed, staged or corrected on this tab; the notes speak of the next session's assignments
only.

**An INDIVIDUAL group** keeps the sheet per student (what was assigned, the records with their match,
another range, corrections) and the next session's assignments per student.

**Tests.** `tests/integration/teacher-recitation.test.tsx` (a collective group shows the group's part
only; recording, refusals, corrections and the read-only states in an INDIVIDUAL group, staging "as
assigned" through "Another range"), `teacher-quran-links.test.tsx` (the range dialogs, in an INDIVIDUAL
group: `teacherIndividualRecitationApi`), and the e2e specs (`signInAsTeacher(page, { learningMode:
'INDIVIDUAL' })`).


## 62. API 0.91.0: a student, session by session

**The report.** `GET /reports/student/sessions` (with `/csv` and `/xlsx`) takes the student report's query
(`period`, `startDate`/`endDate` for CUSTOM, `studentId`, `page`, `pageSize`) and returns
`StudentSessionsReport`: the student, `effectiveStartDate`, and one row per session of the period,
oldest first. Each row holds the session (date, scheduled times, `COMPLETED`/`IN_PROGRESS`, group, teacher),
the attendance (`null` when not marked), memorization and revision (what was `assigned`, what was
`recited` with `matchesAssignment`), and the stored `evaluation` (the scores per category, `null` for a
category the student did not have, and the note), or `null`. The JSON is paged by sessions; the files
hold every session. Nothing is summed, averaged or ranked by the API or here.

**Where it lives.** In `features/reports`: the types (`StudentSessionsReport`, `StudentSessionRow`),
`reportsApi.studentSessions`, and the shared `StudentSessions` component (one card per session:
date, time in the business time zone, group, teacher, the "In progress" and attendance badges;
memorization and revision side by side from `sm`; the score chips and the note). A range shows the
API's first and last ayah and `ayahCount` (`RangeView` needs a `request`, which this schema does not
have). Ranges, names and notes are isolated with `<bdi>`/`dir="auto"` so Arabic text reads in its own
direction inside the English interface. The files use `FileReportKind` (`ReportKind | 'studentSessions'`)
and `reportPath`, which maps `studentSessions` to `student/sessions`; `ReportKind` itself is unchanged,
so the Organization Manager's exhaustive maps are not touched.

**School Manager.** `/school/reports/student-sessions?studentId=…` ("Session by session" in the reports
navigation): the same student choice, period and school guard as the student report (a student of
another school the manager runs is not shown or exported). The student report links to it with the
same student and period, and it links back to the summary and to the student's page.

**Parent.** `/parent/reports/children/:studentId/sessions`, linked from each child in the Parent report
and from the child report, keeping the period. A refused student (`403 REPORT_SCOPE_FORBIDDEN`) is a
failure, never an empty report. With no row, the page explains why: the student joined after the period
(`effectiveStartDate` is `null`) or had no session in it.

**Not added.** The API also allows this report to the Organization Manager and the Teacher; neither has
it in the interface yet.

**Tests.** `reports/types/report-kinds.test.ts` (the file paths); `tests/integration/school-reports.test.tsx`
(from the student report with the period, each session as sent, pages, the empty period, waiting for a
student, another school, the complete Excel file); `tests/integration/parent-reports.test.tsx` (from the
child report and the Parent report, joined after the period, refused, the complete CSV file); the e2e
screen-fit checks in `school-reports.spec.ts` and `parent-dashboard.spec.ts`.


## 63. A longer window for a precise location

`GPS_ACQUISITION_TIMEOUT_MS` is now 60 seconds (it was 30). Indoors, or with the GPS starting cold, a
phone answers first with a network-based fix (often 300–500 m) and needs longer to reach a satellite fix
within `MAX_GPS_ACCURACY_METERS` (20 m, unchanged: the API enforces it). Nothing else changes: the best
reading is kept, handed over as soon as it is precise enough, and an imprecise one is never sent. The
messages take the window from the constant (`{{seconds}}` in `registration:gps.errors.timeout` and
`inaccurate`, as `gps.acquiring` already did), so the text and the timer cannot disagree. The same window
applies everywhere a location is captured (school registration, GPS correction, the Teacher's protected
actions).
