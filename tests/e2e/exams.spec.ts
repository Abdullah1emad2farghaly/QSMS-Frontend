import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * School Manager phase 5 (exams) on real browsers (mobile, tablet, desktop
 * projects). API mocked with page.route() in the Swagger shapes; the exam
 * answer keeps the status the page moves it to, like the API would.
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

const META = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
const DAY = {
  present: 0,
  absent: 0,
  pending: 0,
  total: 0,
  presentPercentage: 0,
  absentPercentage: 0,
};

const EXAM = {
  id: 'f1c2d3e4-a5b6-4c7d-8e9f-0a1b2c3d4e5f',
  schoolId: SCHOOL.id,
  status: 'DRAFT',
  wholeSchool: false,
  groupIds: [GROUP.id],
  startAt: '2026-12-07T08:00:00.000Z',
  endAt: '2026-12-07T10:00:00.000Z',
  questionCount: 10,
  maxScore: 7.5,
  maxTotal: 75,
  examiners: [{ teacherId: TEACHER.id, assignedAt: '2026-11-25T08:00:00.000Z' }],
  createdAt: '2026-11-25T08:00:00.000Z',
};

const RESULTS = {
  examId: EXAM.id,
  status: 'COMPLETED',
  results: [
    {
      id: 'res-1',
      examId: EXAM.id,
      studentId: MEMBER.studentId,
      groupId: GROUP.id,
      scores: [7.5, 6, 7, 5.5, 7.5, 7, 6.5, 7.5, 7, 6],
      total: 67.5,
      maxTotal: 75,
      recordedAt: '2026-12-07T09:00:00.000Z',
    },
  ],
  absent: [
    {
      studentId: 'b7a6c5d4-e3f2-4a1b-9c8d-7e6f5a4b3c2d',
      groupId: GROUP.id,
      fullName: 'Laila Abdelrahman Mohamed Abdelaziz',
    },
  ],
};

async function signInAsSchoolManager(page: Page, status = 'DRAFT') {
  let current = { ...EXAM, status };

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;

    if (key === `POST /exams/${EXAM.id}/schedule`) current = { ...current, status: 'SCHEDULED' };
    if (key === 'POST /exams') {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: current }),
      });
      return;
    }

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
            groupsWithOpenSession: 0,
          },
          teacherAttendance: DAY,
          studentAttendance: DAY,
        },
      },
      [`GET /groups/schools/${SCHOOL.id}`]: { data: [GROUP], meta: META },
      [`GET /teachers/schools/${SCHOOL.id}`]: { data: [TEACHER], meta: META },
      [`GET /exams/schools/${SCHOOL.id}`]: { data: [current], meta: META },
      [`GET /exams/${EXAM.id}`]: { data: current },
      [`POST /exams/${EXAM.id}/schedule`]: { data: current },
      [`GET /exams/${EXAM.id}/groups`]: {
        data: [{ groupId: GROUP.id, groupName: GROUP.name, total: 2, pending: 1 }],
      },
      [`GET /exams/${EXAM.id}/groups/${GROUP.id}/students`]: {
        data: [
          {
            studentId: MEMBER.studentId,
            fullName: MEMBER.fullName,
            groupId: GROUP.id,
            groupName: GROUP.name,
            examinationStatus: 'PENDING',
          },
        ],
        meta: META,
      },
      [`GET /exams/${EXAM.id}/results`]: { data: RESULTS },
      [`GET /students/${MEMBER.studentId}`]: {
        data: {
          id: MEMBER.studentId,
          schoolId: SCHOOL.id,
          organizationId: SCHOOL.organizationId,
          parentId: '5d8e2a14-7b36-4c09-9f21-a8c4e6b0d173',
          fullName: MEMBER.fullName,
          nationalId: '30001010123456',
          gender: 'MALE',
          joinDate: '2026-10-18',
          status: 'ACTIVE',
          address: {
            administrativeUnitId: null,
            villageName: null,
            since: '2026-09-01T08:00:00.000Z',
          },
          createdAt: '2026-10-18T08:00:00.000Z',
          updatedAt: '2026-10-18T08:00:00.000Z',
          groupId: GROUP.id,
          groupName: GROUP.name,
        },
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

const DETAILS = `/school/exams/${EXAM.id}`;

test('the exam pages fit every screen, in both directions', async ({ page }) => {
  await signInAsSchoolManager(page, 'COMPLETED');
  const pages: { path: string; ready: (page: Page) => Promise<void> }[] = [
    {
      path: '/school/exams',
      ready: (page) => expect(page.locator(`a[href="${DETAILS}"]`).first()).toBeVisible(),
    },
    {
      path: '/school/exams/new',
      ready: (page) =>
        expect(page.getByRole('button', { name: /Create exam|إنشاء الامتحان/ })).toBeVisible(),
    },
    {
      path: DETAILS,
      ready: (page) => expect(page.getByRole('link', { name: GROUP.name }).last()).toBeVisible(),
    },
    {
      path: `${DETAILS}?tab=examiners`,
      ready: (page) => expect(page.getByText(TEACHER.name)).toBeVisible(),
    },
    {
      path: `${DETAILS}?tab=results`,
      ready: (page) => expect(page.getByText(RESULTS.absent[0]?.fullName ?? '')).toBeVisible(),
    },
  ];
  for (const direction of ['ltr', 'rtl'] as const) {
    if (direction === 'rtl') await switchToArabic(page);
    for (const { path, ready } of pages) {
      await page.goto(path);
      await ready(page);
      await expectNoHorizontalOverflow(page);
    }
  }
});

test('the sidebar opens the exams, and a draft is scheduled from its page', async ({ page }) => {
  await signInAsSchoolManager(page);
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' }).last();
  await nav.getByRole('link', { name: 'Exams' }).click();
  await expect(page).toHaveURL(/\/school\/exams$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Exams' })).toBeVisible();

  await page.locator(`a[href="${DETAILS}"]`).first().click();
  await expect(page.getByRole('heading', { level: 1, name: /Exam of/ })).toBeVisible();
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Schedule exam' }).click();
  await expect(page.getByText('The exam is scheduled.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Schedule', exact: true })).toBeHidden();
  await expectNoHorizontalOverflow(page);
});

test('a new exam is created as a draft from the form', async ({ page }) => {
  await signInAsSchoolManager(page);
  await page.goto('/school/exams/new');
  await page.getByRole('radio', { name: /Whole school/ }).check({ force: true });
  await page.getByLabel(/Starts at/).fill('2026-12-07T10:00');
  await page.getByLabel(/^Questions/).fill('10');
  await page.getByLabel(/Maximum score per question/).fill('7.5');
  const request = page.waitForRequest((candidate) => candidate.url().endsWith('/api/v1/exams'));
  await page.getByRole('button', { name: 'Create exam' }).click();
  const body = (await request).postDataJSON() as Record<string, unknown>;
  expect(body).toMatchObject({
    wholeSchool: true,
    groupIds: [],
    startAt: '2026-12-07T08:00:00.000Z',
  });
  await expect(page).toHaveURL(new RegExp(`${DETAILS}$`));
});
