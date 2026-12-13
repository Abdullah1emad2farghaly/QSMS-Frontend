import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * School Manager group pages (list, creation, a group's page and its four
 * sections) on real browsers (mobile, tablet, desktop projects). API mocked
 * with page.route() in the Swagger shapes.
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

const TEACHER = {
  id: 'b1d5c6a8-1f2e-4a3b-9c8d-7e6f5a4b3c2d',
  userId: 'user-21',
  organizationId: SCHOOL.organizationId,
  name: 'Khaled Ahmed Hassan',
  phone: '+201001234568',
  schoolIds: [SCHOOL.id],
  createdAt: '2026-09-02T08:00:00.000Z',
  updatedAt: '2026-09-02T08:00:00.000Z',
  groupsCount: 1,
};

const GROUP = {
  id: 'e4a1c3b2-5d6f-4a7b-8c9d-0e1f2a3b4c5d',
  schoolId: SCHOOL.id,
  organizationId: SCHOOL.organizationId,
  name: 'Al Fajr Circle for the memorization of Juz Amma',
  teacher: { id: TEACHER.id, name: TEACHER.name },
  learningMode: 'GROUP',
  progression: 'FORWARD',
  startingSurah: 78,
  status: 'ACTIVE',
  studentsCount: 1,
  createdAt: '2026-09-10T08:00:00.000Z',
  updatedAt: '2026-09-10T08:00:00.000Z',
  sessionState: 'OPEN',
};

const MEMBER = {
  studentId: 'c2e6d7b9-2a3f-4b4c-8d9e-8f7a6b5c4d3e',
  fullName: 'Omar Abdelrahman Mohamed Abdelaziz',
  status: 'ACTIVE',
  assignedAt: '2026-09-12T08:00:00.000Z',
};

const SLOTS = (['SATURDAY', 'MONDAY', 'WEDNESDAY'] as const).map((dayOfWeek, index) => ({
  id: `slot-${index}`,
  groupId: GROUP.id,
  dayOfWeek,
  startTime: '16:30',
  endTime: '18:00',
  status: 'ACTIVE',
  createdAt: '2026-09-10T08:00:00.000Z',
  createdBy: 'user-1',
  retiredAt: null,
  retiredBy: null,
  retireReason: null,
  replacedBySlotId: null,
}));

const SESSION = {
  id: 'session-1',
  schoolId: SCHOOL.id,
  groupId: GROUP.id,
  teacherId: TEACHER.id,
  slotId: 'slot-1',
  occurrenceDate: '2026-11-30',
  scheduledStart: '2026-11-30T14:30:00.000Z',
  scheduledEnd: '2026-11-30T16:00:00.000Z',
  status: 'CANCELLED',
  createdAt: '2026-11-30T14:15:00.000Z',
  startedAt: null,
  completedAt: null,
  cancelledAt: '2026-11-30T10:00:00.000Z',
  cancelledBy: 'user-21',
  cancelSource: 'TEACHER',
  cancelReason: 'The teacher travelled to attend a family occasion in another city',
  slotRetireReason: null,
  substituteTeacherId: null,
};

const HISTORY = {
  id: 'gh-1',
  groupId: GROUP.id,
  action: 'CREATED',
  actorId: 'user-1',
  occurredAt: GROUP.createdAt,
  reason: null,
  previousName: null,
  newName: GROUP.name,
  previousTeacherId: null,
  newTeacherId: TEACHER.id,
  previousLearningMode: null,
  newLearningMode: 'GROUP',
  previousProgression: null,
  newProgression: 'FORWARD',
  previousStartingSurah: null,
  newStartingSurah: 78,
};

const META = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
const DAY = {
  present: 0,
  absent: 0,
  pending: 0,
  total: 0,
  presentPercentage: 0,
  absentPercentage: 0,
};

async function signInAsSchoolManager(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;
    const answers: Record<string, { data: unknown; meta?: unknown }> = {
      'POST /auth/login': { data: session },
      'POST /auth/refresh': { data: session },
      [`GET /schools/${SCHOOL.id}/dashboard`]: {
        data: {
          schoolId: SCHOOL.id,
          school: { id: SCHOOL.id, code: 'SC-000001', name: SCHOOL.name, status: 'ACTIVE' },
          date: '2026-12-01',
          timeZone: 'Africa/Cairo',
          generatedAt: '2026-12-01T08:00:00.000Z',
          statistics: {
            activeStudents: 1,
            activeTeachers: 1,
            activeGroups: 1,
            groupsWithOpenSession: 1,
          },
          teacherAttendance: DAY,
          studentAttendance: DAY,
        },
      },
      'GET /quran/surahs': {
        data: [{ number: 78, nameAr: 'النبأ', ayahCount: 40, firstGlobalPosition: 5673 }],
      },
      [`GET /groups/schools/${SCHOOL.id}`]: { data: [GROUP], meta: META },
      [`GET /groups/${GROUP.id}`]: { data: GROUP },
      [`GET /groups/${GROUP.id}/students`]: { data: [MEMBER], meta: META },
      [`GET /groups/${GROUP.id}/history`]: { data: [HISTORY] },
      [`GET /group-schedules/${GROUP.id}/slots`]: { data: SLOTS },
      [`GET /sessions/groups/${GROUP.id}`]: { data: [SESSION], meta: META },
      [`GET /teachers/schools/${SCHOOL.id}`]: { data: [TEACHER], meta: META },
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

async function switchToArabic(page: Page) {
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    await page
      .getByRole('dialog', { name: 'Navigation menu' })
      .getByRole('button', { name: 'Switch to العربية' })
      .click();
    await page.keyboard.press('Escape');
  } else {
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
}

const DETAILS = `/school/groups/${GROUP.id}`;

const PAGES: { path: string; ready: (page: Page) => Promise<void> }[] = [
  {
    path: '/school/groups',
    ready: (page) => expect(page.getByRole('link', { name: GROUP.name })).toBeVisible(),
  },
  {
    path: '/school/groups/new',
    ready: (page) =>
      expect(page.getByRole('button', { name: /Create group|إنشاء المجموعة/ })).toBeVisible(),
  },
  {
    path: DETAILS,
    ready: (page) => expect(page.getByRole('link', { name: MEMBER.fullName })).toBeVisible(),
  },
  {
    path: `${DETAILS}?tab=schedule`,
    ready: (page) =>
      expect(
        page.getByRole('list', { name: /Weekly schedule|الجدول الأسبوعي/ }).getByRole('listitem'),
      ).toHaveCount(7),
  },
  {
    path: `${DETAILS}?tab=sessions`,
    ready: (page) => expect(page.getByText(SESSION.cancelReason, { exact: false })).toBeVisible(),
  },
  {
    path: `${DETAILS}?tab=history`,
    ready: (page) => expect(page.getByText(/Created|الإنشاء/).first()).toBeVisible(),
  },
];

test('the group pages fit every screen, in both directions', async ({ page }) => {
  await signInAsSchoolManager(page);
  for (const direction of ['ltr', 'rtl'] as const) {
    if (direction === 'rtl') await switchToArabic(page);
    for (const { path, ready } of PAGES) {
      await page.goto(path);
      await ready(page);
      await expectNoHorizontalOverflow(page);
    }
  }
});

test('the sidebar opens the groups, and a group opens on its students', async ({ page }) => {
  await signInAsSchoolManager(page);
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' }).last();
  await nav.getByRole('link', { name: 'Groups' }).click();
  await expect(page).toHaveURL(/\/school\/groups$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Groups' })).toBeVisible();

  await page.getByRole('link', { name: GROUP.name }).click();
  await expect(page.getByRole('heading', { level: 1, name: GROUP.name })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Students' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('tab', { name: 'Weekly schedule' }).click();
  await expect(page).toHaveURL(/tab=schedule/);
});
