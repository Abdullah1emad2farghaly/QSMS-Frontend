import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * The Teacher area on real browsers (mobile, tablet, desktop projects). API
 * mocked with page.route() in Swagger shapes: sign-in, the organization
 * lookup, the surah names and the Teacher's own endpoints. The browser clock
 * is fixed at Wednesday 2 December 2026, 17:50 in Cairo.
 */

const NOW = new Date('2026-12-02T15:50:00.000Z');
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
  accessTokenExpiresAt: new Date(NOW.getTime() + 24 * HOUR).toISOString(),
  refreshToken: 'e2e-refresh',
  refreshTokenExpiresAt: new Date(NOW.getTime() + 720 * HOUR).toISOString(),
  user: {
    id: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    phone: '+201001234568',
    fullName: 'Khaled Ahmed Hassan',
  },
  mustChangePassword: false,
  roles: ['TEACHER'],
  activeRole: 'TEACHER',
  schoolId: SCHOOL.id,
  entityKind: 'SCHOOL',
  activeEntity: SCHOOL,
  availableEntities: [SCHOOL],
  autoSelected: true,
  selectionRequired: false,
};

const teacher = {
  id: '2f8b5d41-9e07-4a36-8c12-b7d0e6a3f945',
  userId: session.user.id,
  organizationId: SCHOOL.organizationId,
  name: 'Khaled Ahmed Hassan',
  phone: '+201001234568',
  schoolIds: [SCHOOL.id],
  createdAt: '2026-09-01T08:00:00.000Z',
  updatedAt: '2026-09-01T08:00:00.000Z',
};

function group(id: string, name: string, studentsCount: number, sessionState: 'OPEN' | 'CLOSED') {
  return {
    id,
    schoolId: SCHOOL.id,
    organizationId: SCHOOL.organizationId,
    name,
    teacher: { id: teacher.id, name: teacher.name },
    learningMode: 'GROUP',
    progression: 'FORWARD',
    startingSurah: 78,
    status: 'ACTIVE',
    studentsCount,
    createdAt: '2026-09-01T08:00:00.000Z',
    updatedAt: '2026-09-01T08:00:00.000Z',
    sessionState,
  };
}

const groups = [
  group('group-fajr', 'Al Fajr Circle — the long name of the dawn memorization circle', 18, 'OPEN'),
  group('group-noor', 'Al Noor Circle', 12, 'CLOSED'),
];

const schedule = [
  {
    id: 'slot-1',
    groupId: 'group-fajr',
    groupName: groups[0]?.name,
    schoolId: SCHOOL.id,
    dayOfWeek: 'SATURDAY',
    startTime: '16:00',
    endTime: '17:00',
  },
  {
    id: 'slot-2',
    groupId: 'group-fajr',
    groupName: groups[0]?.name,
    schoolId: SCHOOL.id,
    dayOfWeek: 'WEDNESDAY',
    startTime: '18:00',
    endTime: '19:00',
  },
  {
    id: 'slot-3',
    groupId: 'group-noor',
    groupName: 'Al Noor Circle',
    schoolId: SCHOOL.id,
    dayOfWeek: 'WEDNESDAY',
    startTime: '20:00',
    endTime: '21:00',
  },
];

const sessions = [
  {
    id: 'session-1',
    schoolId: SCHOOL.id,
    groupId: 'group-fajr',
    teacherId: teacher.id,
    slotId: 'slot-2',
    occurrenceDate: '2026-12-02',
    scheduledStart: '2026-12-02T16:00:00.000Z',
    scheduledEnd: '2026-12-02T17:00:00.000Z',
    status: 'OPEN',
    createdAt: '2026-12-02T15:45:00.000Z',
    startedAt: null,
    completedAt: null,
    cancelledAt: null,
    cancelledBy: null,
    cancelSource: null,
    cancelReason: null,
    slotRetireReason: null,
  },
];

async function signInAsTeacher(page: Page) {
  await page.clock.setFixedTime(NOW);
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
      'GET /quran/surahs': {
        data: [{ number: 78, nameAr: 'النبأ', ayahCount: 40, firstGlobalPosition: 5673 }],
      },
      'GET /teachers/me': { data: teacher },
      'GET /groups/mine': {
        data: groups,
        meta: { page: 1, pageSize: 100, total: groups.length, totalPages: 1 },
      },
      'GET /group-schedules/mine': { data: schedule },
      'GET /sessions/mine': {
        data: sessions,
        meta: { page: 1, pageSize: 20, total: sessions.length, totalPages: 1 },
      },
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
  await page.getByLabel('Phone number').fill('01001234568');
  await page.getByLabel('Password', { exact: true }).fill('secret1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: teacher.name })).toBeVisible();
}

test('a Teacher lands on the teacher dashboard, readable on every screen size and in both directions', async ({
  page,
}) => {
  await signInAsTeacher(page);
  await expect(page).toHaveURL(/\/teacher$/);
  const today = page.getByRole('region', { name: 'Today' });
  await expect(today.getByText('In session now')).toBeVisible();
  await expect(page.getByRole('region', { name: 'This week' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Your groups' }).getByText('18 students'),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
    // Only built pages are listed: the dashboard.
    await expect(
      drawer.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(1);
    await drawer.getByRole('button', { name: 'Switch to العربية' }).click();
    await page.keyboard.press('Escape');
  } else {
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(1);
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('region', { name: 'اليوم' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the teacher dashboard stays within the screen in the dark theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signInAsTeacher(page);
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('a Teacher cannot open the School Manager area', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto('/school/students');
  await expect(
    page.getByRole('heading', { name: 'This area belongs to another role' }),
  ).toBeVisible();
});
