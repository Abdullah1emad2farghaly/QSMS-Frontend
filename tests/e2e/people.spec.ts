import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * School Manager people pages (students, parents, teachers) on real browsers
 * (mobile, tablet, desktop projects). API mocked with page.route() in the
 * Swagger shapes.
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

const ADDRESS = {
  administrativeUnitId: 'unit-7',
  villageName: 'Barmasha',
  since: '2026-09-01T08:00:00.000Z',
};
const PARENT = {
  id: '5d8e2a14-7b36-4c09-9f21-a8c4e6b0d173',
  userId: 'user-11',
  organizationId: SCHOOL.organizationId,
  name: 'Abdelrahman Mohamed Abdelaziz',
  phone: '+201001234567',
  address: ADDRESS,
  schoolIds: [SCHOOL.id],
  createdAt: '2026-09-01T08:00:00.000Z',
  updatedAt: '2026-09-01T08:00:00.000Z',
  childrenCount: 1,
};
const STUDENT = {
  id: 'c2e6d7b9-2a3f-4b4c-8d9e-8f7a6b5c4d3e',
  schoolId: SCHOOL.id,
  organizationId: SCHOOL.organizationId,
  parentId: PARENT.id,
  fullName: 'Omar Abdelrahman Mohamed Abdelaziz',
  nationalId: '30001010123456',
  gender: 'MALE',
  joinDate: '2026-10-18',
  status: 'ACTIVE',
  address: ADDRESS,
  createdAt: '2026-10-18T08:00:00.000Z',
  updatedAt: '2026-10-18T08:00:00.000Z',
  groupId: 'e4a1c3b2-5d6f-4a7b-8c9d-0e1f2a3b4c5d',
  groupName: 'Al Fajr Circle for the memorization of Juz Amma',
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
  groupsCount: 3,
};
const META = { page: 1, pageSize: 20, total: 1, totalPages: 1 };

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
        meta: META,
      },
      'GET /administrative-units/unit-7': {
        data: {
          id: 'unit-7',
          code: null,
          name: 'Qalyub',
          divisionType: { id: 'dt-2', code: 'MARKAZ', name: 'Markaz', pluralName: null },
          hasChildren: false,
          nextStep: 'ENTER_LOCALITY',
          isTerminal: true,
          latitude: null,
          longitude: null,
          country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
          path: [
            {
              id: 'unit-1',
              name: 'Qalyubia',
              divisionType: { id: 'dt-1', code: 'GOV', name: 'Governorate', pluralName: null },
            },
          ],
          status: 'ACTIVE',
        },
      },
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
            activeGroups: 0,
            groupsWithOpenSession: 0,
          },
          teacherAttendance: {
            present: 0,
            absent: 0,
            pending: 0,
            total: 0,
            presentPercentage: 0,
            absentPercentage: 0,
          },
          studentAttendance: {
            present: 0,
            absent: 0,
            pending: 0,
            total: 0,
            presentPercentage: 0,
            absentPercentage: 0,
          },
        },
      },
      [`GET /students/schools/${SCHOOL.id}`]: { data: [STUDENT], meta: META },
      [`GET /students/${STUDENT.id}`]: { data: STUDENT },
      [`GET /students/${STUDENT.id}/history`]: {
        data: [
          {
            id: 'history-1',
            studentId: STUDENT.id,
            action: 'REGISTERED',
            actorId: 'user-1',
            occurredAt: STUDENT.createdAt,
            reason: null,
            previousStatus: null,
            newStatus: 'ACTIVE',
            previousFullName: null,
            newFullName: STUDENT.fullName,
            previousJoinDate: null,
            newJoinDate: STUDENT.joinDate,
          },
        ],
      },
      [`GET /parents/schools/${SCHOOL.id}`]: { data: [PARENT], meta: META },
      [`GET /parents/${PARENT.id}`]: { data: PARENT },
      [`GET /students/parents/${PARENT.id}`]: { data: [STUDENT], meta: META },
      [`GET /teachers/schools/${SCHOOL.id}`]: { data: [TEACHER], meta: META },
      [`GET /teachers/${TEACHER.id}`]: { data: TEACHER },
      [`GET /groups/teacher/${TEACHER.id}`]: {
        data: [
          {
            id: STUDENT.groupId,
            schoolId: SCHOOL.id,
            organizationId: SCHOOL.organizationId,
            name: STUDENT.groupName,
            teacher: { id: TEACHER.id, name: TEACHER.name },
            learningMode: 'GROUP',
            progression: 'FORWARD',
            startingSurah: 78,
            status: 'ACTIVE',
            studentsCount: 1,
            createdAt: '2026-09-10T08:00:00.000Z',
            updatedAt: '2026-09-10T08:00:00.000Z',
            sessionState: 'OPEN',
          },
        ],
        meta: META,
      },
      'GET /quran/surahs': {
        data: [{ number: 78, nameAr: 'النبأ', ayahCount: 40, firstGlobalPosition: 5673 }],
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

const PAGES: { path: string; ready: (page: Page) => Promise<void> }[] = [
  {
    path: '/school/students',
    ready: (page) => expect(page.getByRole('link', { name: STUDENT.fullName })).toBeVisible(),
  },
  {
    path: `/school/students/${STUDENT.id}`,
    ready: (page) =>
      expect(page.getByRole('region', { name: /History|السجل/ }).getByRole('listitem')).toHaveCount(
        1,
      ),
  },
  {
    path: '/school/students/new',
    ready: (page) =>
      expect(page.getByRole('button', { name: /Register student|تسجيل الطالب/ })).toBeVisible(),
  },
  {
    path: '/school/parents',
    ready: (page) => expect(page.getByRole('link', { name: PARENT.name })).toBeVisible(),
  },
  {
    path: `/school/parents/${PARENT.id}`,
    ready: (page) => expect(page.getByRole('link', { name: STUDENT.fullName })).toBeVisible(),
  },
  {
    path: '/school/teachers',
    ready: (page) => expect(page.getByRole('link', { name: TEACHER.name })).toBeVisible(),
  },
  {
    path: `/school/teachers/${TEACHER.id}`,
    ready: (page) => expect(page.getByRole('link', { name: STUDENT.groupName })).toBeVisible(),
  },
];

test('the people pages fit every screen, in both directions', async ({ page }) => {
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

test('the sidebar opens the people pages', async ({ page }) => {
  await signInAsSchoolManager(page);
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' }).last();
  await nav.getByRole('link', { name: 'Students' }).click();
  await expect(page).toHaveURL(/\/school\/students$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Students' })).toBeVisible();
});

test('a student is registered with the fields of the request only, on every screen', async ({
  page,
}) => {
  await signInAsSchoolManager(page);
  await page.goto('/school/students/new');

  await expect(page.getByLabel("Student's full name")).toBeVisible();
  await expect(page.getByLabel('National ID')).toBeVisible();
  // The gender: two choices (visually hidden radios behind their labels), none preselected.
  for (const gender of ['Male', 'Female']) {
    await expect(page.getByRole('radio', { name: gender, exact: true })).not.toBeChecked();
  }
  await expect(page.getByLabel(/Join date/)).toBeVisible();
  await expect(page.getByLabel("Parent's phone number")).toBeVisible();
  await expect(page.getByLabel(/Village or locality/)).toBeVisible();
  // Nothing the API does not take: no separate parent names.
  await expect(page.getByLabel(/Parent's first name/)).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});
