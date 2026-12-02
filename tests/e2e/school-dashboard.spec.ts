import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * The School Manager area on real browsers (mobile, tablet, desktop projects).
 * API mocked with page.route(): sign-in, the organization lookup and the
 * school dashboard (Swagger shapes).
 */

const HOUR = 3_600_000;
const SCHOOL = {
  id: '9a4e7c21-6d03-4b58-8e1f-0c2d5b7a3f64',
  kind: 'SCHOOL',
  organizationId: '7c1d5e93-2b8a-4f60-a1d4-9e3b6c0f8a21',
  administrativeUnitId: null,
  name: 'Al-Huda Quran School',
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
  roles: ['SCHOOL_MANAGER'],
  activeRole: 'SCHOOL_MANAGER',
  schoolId: SCHOOL.id,
  entityKind: 'SCHOOL',
  activeEntity: SCHOOL,
  availableEntities: [SCHOOL],
  autoSelected: true,
  selectionRequired: false,
};

const dashboard = {
  schoolId: SCHOOL.id,
  school: { id: SCHOOL.id, code: 'SC-000001', name: SCHOOL.name, status: 'ACTIVE' },
  date: '2026-12-01',
  timeZone: 'Africa/Cairo',
  generatedAt: '2026-12-01T08:00:00.000Z',
  statistics: {
    activeStudents: 200,
    activeTeachers: 9,
    activeGroups: 12,
    groupsWithOpenSession: 3,
  },
  teacherAttendance: {
    present: 6,
    absent: 1,
    pending: 2,
    total: 9,
    presentPercentage: 66.67,
    absentPercentage: 11.11,
  },
  studentAttendance: {
    present: 120,
    absent: 15,
    pending: 45,
    total: 180,
    presentPercentage: 66.67,
    absentPercentage: 8.33,
  },
};

async function signInAsSchoolManager(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;
    const answers: Record<string, { data: unknown; meta?: unknown }> = {
      'POST /auth/login': { data: session },
      'POST /auth/refresh': { data: session },
      'GET /organizations/lookup': {
        data: [{ id: SCHOOL.organizationId, name: 'Al Huda Foundation' }],
        meta: { page: 1, pageSize: 100, total: 1, totalPages: 1 },
      },
      [`GET /schools/${SCHOOL.id}/dashboard`]: { data: dashboard },
    };
    const answer = answers[key];
    await route.fulfill({
      status: answer ? 200 : 501,
      contentType: 'application/json',
      body: JSON.stringify(
        answer
          ? { success: true, data: answer.data, ...(answer.meta ? { meta: answer.meta } : {}) }
          : { success: false, error: { code: 'NOT_MOCKED', message: key, locale: 'en' } },
      ),
    });
  });

  await page.goto('/login');
  await page.getByLabel('Phone number').fill('01001234567');
  await page.getByLabel('Password', { exact: true }).fill('secret1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: SCHOOL.name })).toBeVisible();
}

test('a School Manager lands on the school dashboard, readable on every screen size and in both directions', async ({
  page,
}) => {
  await signInAsSchoolManager(page);
  await expect(page).toHaveURL(/\/school$/);
  await expect(page.getByRole('region', { name: 'Teacher attendance today' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Student attendance today' })).toBeVisible();
  await expect(page.getByText('200', { exact: true })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
    // Only built pages are listed: dashboard, students, parents, teachers, groups, exams, billing, reports, import, activity.
    await expect(
      drawer.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(10);
    await drawer.getByRole('button', { name: 'Switch to العربية' }).click();
    await page.keyboard.press('Escape');
  } else {
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(10);
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('region', { name: 'حضور المعلمين اليوم' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the school dashboard stays within the screen in the dark theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signInAsSchoolManager(page);
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('region', { name: 'Teacher attendance today' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
