import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * Schools of the Organization Manager on real browsers (mobile, tablet,
 * desktop projects). The API is mocked with page.route() in Swagger shapes.
 */

const HOUR = 3_600_000;
const ORG = {
  id: '7c1d5e93-2b8a-4f60-a1d4-9e3b6c0f8a21',
  kind: 'ORGANIZATION',
  organizationId: null,
  administrativeUnitId: null,
  name: 'Al Huda Foundation',
};
const SCHOOL_ID = 'a3f1c2d4-5b6e-4f70-8a91-b2c3d4e5f607';

const session = {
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
  roles: ['ORGANIZATION_MANAGER'],
  activeRole: 'ORGANIZATION_MANAGER',
  schoolId: null,
  entityKind: 'ORGANIZATION',
  activeEntity: ORG,
  availableEntities: [ORG],
  autoSelected: true,
  selectionRequired: false,
};

const divisionType = (name: string) => ({
  id: `type-${name}`,
  code: name.toUpperCase(),
  name,
  pluralName: null,
});

const school = {
  id: SCHOOL_ID,
  code: 'SC-000001',
  name: 'Al Noor Quran School for Boys',
  status: 'ACTIVE',
  organizationId: ORG.id,
  countryId: 'eg',
  villageName: 'Ezbet El Nakhl',
  gps: { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 },
  administrativeUnitId: 'dist-1',
  administrativeUnit: {
    id: 'dist-1',
    name: 'Nasr City',
    divisionType: divisionType('District'),
    country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
    path: [{ id: 'gov-1', name: 'Cairo', divisionType: divisionType('Governorate') }],
  },
  createdBy: 'user-1',
  applicantUserId: null,
  applicantName: null,
  decidedBy: 'user-1',
  decidedAt: '2026-02-01T09:00:00.000Z',
  rejectionReason: null,
  createdAt: '2026-01-20T09:00:00.000Z',
  updatedAt: '2026-02-01T09:00:00.000Z',
};

const REQUEST_ID = 'c5e3d4f6-7a8b-4c90-9d12-e3f4a5b6c708';
const request = {
  ...school,
  id: REQUEST_ID,
  code: 'SC-000002',
  name: 'Dar Al Arqam Quran School for Girls',
  status: 'PENDING',
  applicantUserId: 'user-9',
  applicantName: 'Omar Said Abdel Rahman',
  decidedBy: null,
  decidedAt: null,
};

const answers: Record<string, { data: unknown; meta?: unknown }> = {
  'POST /auth/login': { data: session },
  'POST /auth/refresh': { data: session },
  [`GET /organizations/${ORG.id}`]: {
    data: {
      id: ORG.id,
      code: 'ORG-000001',
      name: ORG.name,
      status: 'ACTIVE',
      countryId: 'eg',
      address: { administrativeUnitId: null, villageName: null },
      createdAt: '2026-01-10T09:00:00.000Z',
      updatedAt: '2026-11-01T09:00:00.000Z',
    },
  },
  'GET /countries/eg/administrative-units': { data: { items: [], childTypes: [] } },
  'GET /schools': { data: [school], meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 } },
  [`GET /schools/${SCHOOL_ID}`]: { data: school },
  [`GET /schools/${SCHOOL_ID}/manager`]: { data: { schoolId: SCHOOL_ID, manager: null } },
  [`GET /schools/${SCHOOL_ID}/manager/history`]: { data: [] },
  [`GET /schools/${REQUEST_ID}`]: { data: request },
  [`GET /organizations/${ORG.id}/users`]: {
    data: [
      {
        id: 'user-6',
        fullName: 'Khaled Nour Saleh Abdel Aziz',
        phone: '+201001114444',
        linkedAs: ['REGION_MANAGER'],
      },
    ],
  },
  [`GET /organizations/${ORG.id}/region-managers`]: {
    data: [
      {
        id: 'ra-1',
        userId: 'user-6',
        organizationId: ORG.id,
        administrativeUnitId: 'dist-1',
        assignedAt: '2026-06-01T09:00:00.000Z',
        assignedBy: 'user-1',
        revokedAt: null,
        revokedBy: null,
        active: true,
      },
    ],
    meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
  },
  [`GET /organizations/${ORG.id}/region-managers/history`]: { data: [] },
  'GET /administrative-units/dist-1': {
    data: {
      id: 'dist-1',
      code: null,
      name: 'Nasr City',
      divisionType: divisionType('District'),
      hasChildren: false,
      nextStep: 'ENTER_LOCALITY',
      isTerminal: false,
      latitude: null,
      longitude: null,
      country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
      path: [{ id: 'gov-1', name: 'Cairo', divisionType: divisionType('Governorate') }],
      status: 'ACTIVE',
    },
  },
};

async function signInAsManager(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const answer = answers[`${request.method()} ${path}`];
    await route.fulfill({
      status: answer ? 200 : 501,
      contentType: 'application/json',
      body: JSON.stringify(
        answer
          ? {
              success: true,
              data: answer.data,
              ...(answer.meta === undefined ? {} : { meta: answer.meta }),
            }
          : { success: false, error: { code: 'NOT_MOCKED', message: path, locale: 'en' } },
      ),
    });
  });
  await page.goto('/login');
  await page.getByLabel('Phone number').fill('01001234567');
  await page.getByLabel('Password', { exact: true }).fill('secret1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: ORG.name })).toBeVisible();
}

test('lists the schools and opens one, without breaking the layout', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/org/schools');

  await expect(page.getByRole('heading', { level: 1, name: 'Schools' })).toBeVisible();
  await expect(page.getByRole('link', { name: school.name })).toBeVisible();
  // Phones and tablets get cards instead of a table: nothing to scroll sideways.
  const compact = (page.viewportSize()?.width ?? 1280) < 1024;
  await expect(page.getByRole('table')).toHaveCount(compact ? 0 : 1);
  if (compact)
    await expect(page.getByRole('list', { name: 'Schools of the organization' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('link', { name: school.name }).click();
  await expect(page).toHaveURL(new RegExp(`/org/schools/${SCHOOL_ID}$`));
  await expect(page.getByRole('heading', { level: 1, name: school.name })).toBeVisible();
  await expect(page.getByText('This school has no manager at the moment.')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the schools pages fit every screen in Arabic too', async ({ page }) => {
  await signInAsManager(page);
  await page.evaluate(() => window.localStorage.setItem('qsms.language', 'ar'));
  await page.goto('/org/schools');

  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1, name: 'المدارس' })).toBeVisible();
  await expect(page.getByRole('link', { name: school.name })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto(`/org/schools/${SCHOOL_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: school.name })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/org/schools/new');
  await expect(page.getByRole('heading', { level: 1, name: 'إضافة مدرسة' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the request review page fits every screen, with its actions', async ({ page }) => {
  await signInAsManager(page);
  await page.goto(`/org/school-requests/${REQUEST_ID}`);

  await expect(page.getByRole('heading', { level: 1, name: request.name })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reject' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByRole('dialog', { name: `Reject ${request.name}?` })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the region managers page fits every screen', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/org/region-managers');

  await expect(page.getByRole('heading', { level: 1, name: 'Region managers' })).toBeVisible();
  await expect(page.getByText('Khaled Nour Saleh Abdel Aziz')).toBeVisible();
  await expect(page.getByText('Nasr City')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Assign a region manager' }).click();
  await expect(page.getByRole('dialog', { name: 'Assign a region manager' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
