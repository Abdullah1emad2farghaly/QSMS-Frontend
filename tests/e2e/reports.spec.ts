import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * Reports and the activity log of the Organization Manager on real browsers
 * (mobile, tablet, desktop projects). The API is mocked with page.route() in
 * Swagger 0.73.0 shapes.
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

const period = { kind: 'THIS_MONTH', startDate: '2026-11-01', endDate: '2026-11-30' };
const fulfilment = { records: 12, fulfilled: 9, notFulfilled: 2, unscheduled: 1 };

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
  'GET /schools': { data: [], meta: { page: 1, pageSize: 50, total: 0, totalPages: 1 } },
  'GET /reports/memorization': {
    data: {
      type: 'MEMORIZATION',
      period,
      generatedAt: '2026-11-30T10:00:00.000Z',
      rows: [
        {
          studentId: 'st-1',
          studentName: 'Abdel Rahman Mohamed Abdel Aziz El Sayed',
          schoolId: 's-1',
          schoolName: 'Al Noor Quran School for Boys of Nasr City',
          groupId: 'g-1',
          groupName: 'Al Fajr Memorization Circle',
          ...fulfilment,
        },
      ],
      totals: fulfilment,
    },
    meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
  },
  'GET /audit-logs': {
    data: [
      {
        id: 'log-1',
        actorUserId: 'user-2',
        actorName: 'Mariam Adel Hassan Abdel Fattah',
        action: 'APPROVE',
        module: 'schools',
        entityType: 'School',
        entityTypeName: { ar: 'مدرسة', en: 'School' },
        entityId: '0d3c3d6e-3d1a-4b55-9d39-2b5f1b9e7a10',
        entityName: 'Dar Al Arqam Quran School for Girls of Nasr City',
        before: {
          status: 'PENDING',
          note: 'A long value that must wrap inside the dialog rather than scroll sideways',
        },
        after: { status: 'APPROVED' },
        ipAddress: '10.0.0.8',
        userAgent:
          'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
        organizationId: ORG.id,
        organizationName: ORG.name,
        schoolId: '0d3c3d6e-3d1a-4b55-9d39-2b5f1b9e7a10',
        schoolName: 'Dar Al Arqam Quran School for Girls of Nasr City',
        timestamp: '2026-11-29T09:30:00.000Z',
        // 0.84.0: readable fields, in the request's language (long values must wrap).
        eventType: 'SchoolApproved',
        language: 'en',
        actionLabel: 'Approved',
        moduleLabel: 'Schools',
        entityTypeLabel: 'School',
        description:
          'Mariam Adel Hassan Abdel Fattah approved the school Dar Al Arqam Quran School for Girls of Nasr City.',
        beforeDetails: [
          { field: 'status', label: 'Status', value: 'PENDING', displayValue: 'Pending review' },
          {
            field: 'note',
            label: 'Note',
            value: 'A long value that must wrap inside the dialog rather than scroll sideways',
            displayValue:
              'A long value that must wrap inside the dialog rather than scroll sideways',
          },
        ],
        afterDetails: [
          { field: 'status', label: 'Status', value: 'APPROVED', displayValue: 'Approved' },
        ],
      },
    ],
    meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
  },
};
answers['GET /reports/parents'] = {
  data: {
    type: 'PARENT_LIST',
    generatedAt: '2026-11-30T10:00:00.000Z',
    rows: [
      {
        parentId: 'p-1',
        name: 'Mohamed Ali Hassan Abdel Rahman El Sayed',
        phone: '+201001234567',
        schools: [{ schoolId: 's-1', schoolName: 'Al Noor Quran School for Boys of Nasr City' }],
        children: [
          {
            studentId: 'st-1',
            name: 'Ahmed Mohamed Ali Hassan',
            schoolId: 's-1',
            schoolName: 'Al Noor Quran School for Boys of Nasr City',
          },
          {
            studentId: 'st-2',
            name: 'Omar Mohamed Ali Hassan',
            schoolId: 's-1',
            schoolName: 'Al Noor Quran School for Boys of Nasr City',
          },
        ],
        childrenCount: 2,
      },
    ],
    totals: { parents: 1 },
  },
  meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
};
answers['GET /audit-logs/log-1'] = { data: (answers['GET /audit-logs']?.data as unknown[])[0] };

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

test('opens a report from the hub without breaking the layout', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/org/reports');

  await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('link', { name: /^Memorization/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Memorization' })).toBeVisible();
  await expect(page.getByText('Abdel Rahman Mohamed Abdel Aziz El Sayed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'CSV' })).toBeEnabled();
  await expectNoHorizontalOverflow(page);
});

test('lists the activity log and opens an entry without breaking the layout', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/org/activity-log');

  await expect(page.getByRole('heading', { level: 1, name: 'Activity log' })).toBeVisible();
  await expect(page.getByText('Mariam Adel Hassan Abdel Fattah', { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // The whole row (or card on small screens) opens the entry.
  await page.getByText('Mariam Adel Hassan Abdel Fattah', { exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Activity details' });
  await expect(dialog.getByRole('table', { name: 'Changes' })).toBeVisible();
  await expect(dialog.getByText('Changed: 2 of 2')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await dialog.getByRole('button', { name: 'Technical details' }).click();
  await expect(dialog.getByText('10.0.0.8')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('lists the parents without breaking the layout', async ({ page }) => {
  await signInAsManager(page);
  await page.goto('/org/reports/parents');

  await expect(page.getByRole('heading', { level: 1, name: 'Parents' })).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Mohamed Ali Hassan Abdel Rahman El Sayed' }),
  ).toBeVisible();
  // No period, search or sort: the API offers none for this report.
  await expect(page.getByLabel('Period')).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});
