import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * The Organization Manager shell on real browsers (mobile, tablet, desktop
 * projects). API mocked with page.route(): sign-in, the organization, countries.
 */

const HOUR = 3_600_000;
const ORG = {
  id: '7c1d5e93-2b8a-4f60-a1d4-9e3b6c0f8a21',
  kind: 'ORGANIZATION',
  organizationId: null,
  administrativeUnitId: null,
  name: 'Al Huda Foundation',
};

const session = {
  tokenType: 'Bearer',
  accessToken: 'e2e-access',
  accessTokenExpiresAt: new Date(Date.now() + HOUR).toISOString(),
  refreshToken: 'e2e-refresh',
  refreshTokenExpiresAt: new Date(Date.now() + 720 * HOUR).toISOString(),
  user: { id: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10', phone: '+201001234567', fullName: 'Ahmed Ali Hassan' },
  mustChangePassword: false,
  roles: ['ORGANIZATION_MANAGER'],
  activeRole: 'ORGANIZATION_MANAGER',
  schoolId: null,
  entityKind: 'ORGANIZATION',
  activeEntity: ORG,
  availableEntities: [ORG],
  autoSelected: true,
  selectionRequired: false,
};

const organization = {
  id: ORG.id,
  code: 'ORG-000001',
  name: ORG.name,
  status: 'ACTIVE',
  countryId: 'eg',
  address: { administrativeUnitId: null, villageName: null },
  createdAt: '2026-01-10T09:00:00.000Z',
  updatedAt: '2026-11-01T09:00:00.000Z',
};

const PAGE_META = { page: 1, pageSize: 5, total: 1, totalPages: 1 };

/** Dashboard answers (Swagger shapes): counts, statistics, one request, one audit record. */
const dashboard: Record<string, { data: unknown; meta?: unknown }> = {
  [`GET /organizations/${ORG.id}/dashboard`]: {
    data: {
      organizationId: ORG.id,
      schools: { total: 18, active: 12, pending: 3, inactive: 1, rejected: 2 },
      schoolRequests: { pending: 3 },
    },
  },
  [`GET /organizations/${ORG.id}/statistics`]: {
    data: { organizationId: ORG.id, schoolsCount: 12, groupsCount: 40, studentsCount: 1250 },
  },
  'GET /schools': {
    data: [
      {
        id: 'b1d5c6a8-1f2e-4a3b-9c8d-7e6f5a4b3c2d',
        code: 'SC-000007',
        name: 'Dar Al Arqam School',
        status: 'PENDING',
        organizationId: ORG.id,
        countryId: 'eg',
        villageName: 'Ezbet El Nakhl',
        gps: { latitude: 30.05, longitude: 31.33, accuracyMeters: 8 },
        administrativeUnitId: 'unit-1',
        administrativeUnit: { id: 'unit-1', name: 'Nasr City' },
        createdBy: 'user-9',
        applicantUserId: 'user-9',
        applicantName: 'Omar Said',
        decidedBy: null,
        decidedAt: null,
        rejectionReason: null,
        createdAt: new Date(Date.now() - 2 * HOUR).toISOString(),
        updatedAt: new Date(Date.now() - 2 * HOUR).toISOString(),
      },
    ],
    meta: { ...PAGE_META, total: 3 },
  },
  'GET /audit-logs': {
    data: [
      {
        id: 'c2e6d7b9-2a3f-4b4c-8d9e-8f7a6b5c4d3e',
        actorUserId: 'user-1',
        actorName: 'Mona Adel',
        action: 'APPROVE',
        module: 'schools',
        entityType: 'School',
        entityId: 'school-1',
        before: null,
        after: null,
        ipAddress: null,
        userAgent: null,
        organizationId: ORG.id,
        schoolId: null,
        timestamp: new Date(Date.now() - HOUR).toISOString(),
        // 0.84.0: readable fields, in the request's language.
        language: 'en',
        actionLabel: 'Approved',
        description: 'Mona Adel approved the school Al Noor School.',
      },
    ],
    meta: PAGE_META,
  },
};

async function signInAsManager(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;
    const listOrCounts = dashboard[key];
    const meta = listOrCounts?.meta;
    const data =
      key === 'POST /auth/login' || key === 'POST /auth/refresh'
        ? session
        : key === `GET /organizations/${ORG.id}`
          ? organization
          : key === 'GET /countries'
            ? { items: [] }
            : listOrCounts?.data;
    await route.fulfill({
      status: data === undefined ? 501 : 200,
      contentType: 'application/json',
      body: JSON.stringify(
        data === undefined
          ? { success: false, error: { code: 'NOT_MOCKED', message: key, locale: 'en' } }
          : { success: true, data, ...(meta === undefined ? {} : { meta }) },
      ),
    });
  });

  await page.goto('/login');
  await page.getByLabel('Phone number').fill('01001234567');
  await page.getByLabel('Password', { exact: true }).fill('secret1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: ORG.name })).toBeVisible();
}


test('lands in the shell with the active organization in both directions', async ({ page }) => {
  await signInAsManager(page);
  await expect(page).toHaveURL(/\/org$/);
  await expect(page.getByRole('region', { name: 'Schools by status' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    // Phones and tablets keep language and theme in the drawer.
    await menuButton.click();
    await page.getByRole('dialog', { name: 'Navigation menu' }).getByRole('button', { name: 'Switch to العربية' }).click();
    await page.keyboard.press('Escape');
  } else {
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expectNoHorizontalOverflow(page);
});

test('the navigation works on every screen size', async ({ page }) => {
  await signInAsManager(page);
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });

  if (await menuButton.isVisible()) {
    await menuButton.click();
    const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
    await expect(drawer.getByRole('link', { name: 'Organization profile' })).toBeVisible();
    await drawer.getByRole('link', { name: 'Organization profile' }).click();
    await expect(drawer).toBeHidden();
  } else {
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav.getByRole('link', { name: 'Organization profile' })).toBeVisible();
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await page.reload();
    // The collapsed preference survives a reload.
    await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  }
});

test('the context switcher shows the active role and organization', async ({ page }) => {
  await signInAsManager(page);
  await page.getByRole('button', { name: /Change role or workspace/ }).click();
  const switcher = page.getByRole('dialog', { name: 'Role and workspace' });
  await expect(switcher.getByText('Your roles')).toBeVisible();
  await expect(switcher.getByRole('button', { name: ORG.name })).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Escape');
  await expect(switcher).toBeHidden();
});

test('the dashboard shows the organization at a glance on every screen size', async ({ page }) => {
  await signInAsManager(page);
  await expect(page.getByRole('region', { name: 'School requests' }).getByText('Dar Al Arqam School')).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'Recent activity' })
      .getByText('Mona Adel approved the school Al Noor School.'),
  ).toBeVisible();
  await expect(page.getByText('1,250')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
