import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * End-to-end checks on the production build. The API is mocked at the
 * network layer (page.route), so these verify the real browser behaviour:
 * layout per device, direction, theme, persistence and navigation.
 */

interface MockResponse {
  status: number;
  body?: unknown;
}

const HOUR = 3_600_000;

function authTokens(overrides: Record<string, unknown> = {}) {
  return {
    tokenType: 'Bearer',
    accessToken: 'e2e-access',
    accessTokenExpiresAt: new Date(Date.now() + HOUR).toISOString(),
    refreshToken: 'e2e-refresh',
    refreshTokenExpiresAt: new Date(Date.now() + 720 * HOUR).toISOString(),
    user: {
      id: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
      phone: '+201001234567',
      fullName: 'Ahmed Ali Hassan',
    },
    mustChangePassword: false,
    roles: ['MAIN_ADMIN'],
    activeRole: 'MAIN_ADMIN',
    schoolId: null,
    entityKind: null,
    activeEntity: null,
    availableEntities: [],
    autoSelected: false,
    selectionRequired: false,
    ...overrides,
  };
}

const ok = (data: unknown): MockResponse => ({ status: 200, body: { success: true, data } });
const failure = (status: number, code: string): MockResponse => ({
  status,
  body: { success: false, error: { code, message: code, locale: 'en' } },
});

async function mockApi(page: Page, routes: Record<string, MockResponse>) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const response = routes[`${request.method()} ${path}`] ?? failure(501, 'NOT_MOCKED');
    await route.fulfill({
      status: response.status,
      contentType: 'application/json',
      body: response.body === undefined ? '' : JSON.stringify(response.body),
    });
  });
}

test.describe('public screens', () => {
  for (const path of ['/login', '/forgot-password', '/register/organization', '/register/school']) {
    test(`${path} fits the viewport in both directions`, async ({ page }) => {
      await mockApi(page, {
        'GET /countries': ok({ items: [] }),
        'GET /organizations/lookup': ok([]),
      });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectNoHorizontalOverflow(page);

      await page.getByRole('button', { name: 'Switch to العربية' }).click();
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      await expectNoHorizontalOverflow(page);
    });
  }
});

test.describe('sign in', () => {
  test('signs in and lands on the account page', async ({ page }) => {
    await mockApi(page, { 'POST /auth/login': ok(authTokens()) });
    // From the landing page, as a visitor would.
    await page.goto('/');
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel('Phone number').fill('01001234567');
    await page.getByLabel('Password', { exact: true }).fill('secret1');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('restores the session after a reload', async ({ page }) => {
    await mockApi(page, {
      'POST /auth/login': ok(authTokens()),
      'POST /auth/refresh': ok(
        authTokens({ accessToken: 'e2e-access-2', refreshToken: 'e2e-refresh-2' }),
      ),
    });
    await page.goto('/login');
    await page.getByLabel('Phone number').fill('01001234567');
    await page.getByLabel('Password', { exact: true }).fill('secret1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
  });

  test('explains wrong credentials', async ({ page }) => {
    await mockApi(page, { 'POST /auth/login': failure(401, 'INVALID_CREDENTIALS') });
    await page.goto('/login');
    await page.getByLabel('Phone number').fill('01001234567');
    await page.getByLabel('Password', { exact: true }).fill('wrong');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('alert')).toContainText(
      'The phone number or password is incorrect.',
    );
  });
});

test.describe('preferences', () => {
  test('keeps Arabic (RTL) after a reload', async ({ page }) => {
    await mockApi(page, {});
    await page.goto('/login');
    await page.getByRole('button', { name: 'Switch to العربية' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('تسجيل الدخول');

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  });

  test('switches to dark mode and keeps it after a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await mockApi(page, {});
    await page.goto('/login');
    await page.getByRole('radio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);

    await page.reload();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  });
});

test('shows the not-found page for unknown routes', async ({ page }) => {
  await mockApi(page, {});
  await page.goto('/does-not-exist');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});
