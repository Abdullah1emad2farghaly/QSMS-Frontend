import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * School Manager phase 7 (reports of the active school) on real browsers
 * (mobile, tablet, desktop projects). API mocked with page.route() in the
 * Swagger shapes. Charts are drawn by Recharts from the API's complete rows.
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

const GROUP = {
  id: 'e4a1c3b2-5d6f-4a7b-8c9d-0e1f2a3b4c5d',
  name: 'Al Fajr Circle for the memorization of Juz Amma',
};
const STUDENT = {
  id: 'c2e6d7b9-2a3f-4b4c-8d9e-8f7a6b5c4d3e',
  name: 'Omar Abdelrahman Mohamed Abdelaziz',
};
const TEACHER = { id: 'b1d5c6a8-1f2e-4a3b-9c8d-7e6f5a4b3c2d', name: 'Hassan Ali Mahmoud' };
const PERIOD = { kind: 'THIS_MONTH', startDate: '2026-12-01', endDate: '2026-12-31' };
const GENERATED = '2026-12-02T10:00:00.000Z';
const DAY = {
  present: 0,
  absent: 0,
  pending: 0,
  total: 0,
  presentPercentage: 0,
  absentPercentage: 0,
};
const counts = (present: number, absent: number) => ({ present, absent, total: present + absent });
const fulfilment = { records: 12, fulfilled: 9, notFulfilled: 2, unscheduled: 1 };
const evaluation = {
  evaluations: 4,
  scores: {
    MEMORIZATION: { count: 4, average: 7.5 },
    REVISION: { count: 4, average: 8.25 },
    PERFORMANCE: { count: 0, average: null },
    TAJWEED: { count: 4, average: 6 },
  },
};
const meta = (total: number) => ({ page: 1, pageSize: 20, total, totalPages: 1 });

/** A range as `GET /reports/student/sessions` (0.91.0) computes it. */
const SESSION_RANGE = {
  unit: 'AYAHS',
  first: { surah: 78, ayah: 1 },
  last: { surah: 79, ayah: 5 },
  segments: [
    { surah: 78, firstAyah: 1, lastAyah: 40 },
    { surah: 79, firstAyah: 1, lastAyah: 5 },
  ],
  ayahCount: 45,
};

const studentReport = {
  type: 'STUDENT',
  period: PERIOD,
  generatedAt: GENERATED,
  student: {
    id: STUDENT.id,
    name: STUDENT.name,
    schoolId: SCHOOL.id,
    schoolName: SCHOOL.name,
    joinDate: '2026-09-01',
  },
  effectiveStartDate: '2026-12-01',
  sections: {
    attendance: {
      rows: [{ groupId: GROUP.id, groupName: GROUP.name, ...counts(18, 2) }],
      totals: counts(18, 2),
    },
    memorization: {
      rows: [{ groupId: GROUP.id, groupName: GROUP.name, ...fulfilment }],
      totals: fulfilment,
    },
    revision: {
      rows: [],
      totals: { records: 0, fulfilled: 0, notFulfilled: 0, unscheduled: 0 },
    },
    evaluations: {
      rows: [{ groupId: GROUP.id, groupName: GROUP.name, ...evaluation }],
      totals: evaluation,
    },
    examResults: { counts: { examined: 0, absent: 0, total: 0 }, rows: [] },
    subscriptions: {
      statusAsOf: GENERATED,
      rows: [{ month: '2026-12', status: 'PAID' }],
      totals: { paid: 1, unpaid: 0, waived: 0, total: 1 },
    },
    groupHistory: {
      rows: [
        { groupId: GROUP.id, groupName: GROUP.name, from: '2026-12-01', to: null, current: true },
      ],
    },
  },
};

async function signInAsSchoolManager(page: Page) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;

    if (key === 'GET /reports/attendance/csv') {
      await route.fulfill({
        status: 200,
        contentType: 'text/csv; charset=utf-8',
        headers: { 'content-disposition': 'attachment; filename="attendance-report.csv"' },
        body: '﻿Name,Present,Absent\n',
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
          date: '2026-12-02',
          timeZone: 'Africa/Cairo',
          generatedAt: GENERATED,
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
      'GET /reports/attendance': {
        data: {
          type: 'ATTENDANCE',
          period: PERIOD,
          generatedAt: GENERATED,
          rows: [
            {
              subjectType: 'STUDENT',
              subjectId: STUDENT.id,
              subjectName: STUDENT.name,
              schoolId: SCHOOL.id,
              schoolName: SCHOOL.name,
              groupId: GROUP.id,
              groupName: GROUP.name,
              ...counts(18, 2),
            },
            {
              subjectType: 'TEACHER',
              subjectId: TEACHER.id,
              subjectName: TEACHER.name,
              schoolId: SCHOOL.id,
              schoolName: SCHOOL.name,
              groupId: GROUP.id,
              groupName: GROUP.name,
              ...counts(19, 1),
            },
          ],
          totals: { students: counts(18, 2), teachers: counts(19, 1) },
        },
      },
      ...Object.fromEntries(
        (['memorization', 'revision'] as const).map((kind) => [
          `GET /reports/${kind}`,
          {
            data: {
              type: kind.toUpperCase(),
              period: PERIOD,
              generatedAt: GENERATED,
              rows: [
                {
                  studentId: STUDENT.id,
                  studentName: STUDENT.name,
                  schoolId: SCHOOL.id,
                  schoolName: SCHOOL.name,
                  groupId: GROUP.id,
                  groupName: GROUP.name,
                  ...fulfilment,
                },
              ],
              totals: fulfilment,
            },
            meta: meta(1),
          },
        ]),
      ),
      'GET /reports/evaluation': {
        data: {
          type: 'EVALUATION',
          period: PERIOD,
          generatedAt: GENERATED,
          rows: [
            {
              studentId: STUDENT.id,
              studentName: STUDENT.name,
              schoolId: SCHOOL.id,
              schoolName: SCHOOL.name,
              groupId: GROUP.id,
              groupName: GROUP.name,
              ...evaluation,
            },
          ],
          totals: evaluation,
        },
        meta: meta(1),
      },
      'GET /reports/payment': {
        data: {
          type: 'PAYMENT',
          period: PERIOD,
          generatedAt: GENERATED,
          rows: [
            ['2026-10', 28, 10, 2],
            ['2026-11', 30, 8, 2],
            ['2026-12', 12, 26, 2],
          ].map(([month, paid, unpaid, waived]) => ({
            schoolId: SCHOOL.id,
            schoolName: SCHOOL.name,
            month,
            paid,
            unpaid,
            waived,
            subscriptions: 40,
            paymentsRecorded: Number(paid) + 1,
            paymentsReversed: 1,
          })),
          totals: {
            paid: 70,
            unpaid: 44,
            waived: 6,
            subscriptions: 120,
            paymentsRecorded: 73,
            paymentsReversed: 3,
          },
        },
      },
      'GET /reports/group': {
        data: {
          type: 'GROUP',
          period: PERIOD,
          generatedAt: GENERATED,
          group: {
            id: GROUP.id,
            name: GROUP.name,
            schoolId: SCHOOL.id,
            schoolName: SCHOOL.name,
            learningMode: 'IN_PERSON',
            status: 'ACTIVE',
            teacherName: TEACHER.name,
          },
          students: [
            {
              studentId: STUDENT.id,
              name: STUDENT.name,
              effectiveStartDate: '2026-12-01',
              attendance: counts(18, 2),
              memorization: fulfilment,
              revision: fulfilment,
              evaluations: evaluation,
              exams: { examined: 0, absent: 0, total: 0 },
            },
          ],
          totals: {
            students: 1,
            attendance: counts(18, 2),
            memorization: fulfilment,
            revision: fulfilment,
            evaluations: evaluation,
            exams: { examined: 0, absent: 0, total: 0 },
          },
          teacherAttendance: counts(19, 1),
        },
        meta: meta(1),
      },
      'GET /reports/student': { data: studentReport, meta: meta(0) },
      'GET /reports/student/sessions': {
        data: {
          type: 'STUDENT_SESSIONS',
          period: PERIOD,
          generatedAt: GENERATED,
          student: studentReport.student,
          effectiveStartDate: '2026-12-01',
          rows: [
            {
              sessionId: 'session-1',
              date: '2026-12-05',
              scheduledStart: '2026-12-05T16:00:00.000Z',
              scheduledEnd: '2026-12-05T17:00:00.000Z',
              sessionStatus: 'COMPLETED',
              groupId: 'group-1',
              groupName: 'A circle with a rather long name to test wrapping',
              teacherId: 'teacher-1',
              teacherName: 'Mahmoud Ali Hassan Abdel Rahman',
              attendance: 'PRESENT',
              memorization: {
                assigned: [{ assignmentId: 'a-1', range: SESSION_RANGE }],
                recited: [
                  {
                    recordId: 'r-1',
                    assignmentId: 'a-1',
                    range: SESSION_RANGE,
                    matchesAssignment: false,
                  },
                ],
              },
              revision: { assigned: [], recited: [] },
              evaluation: {
                scores: { MEMORIZATION: 9, REVISION: 7.5, PERFORMANCE: 8, TAJWEED: null },
                note: 'A long note from the Teacher about the recitation, to check that it wraps on a phone.',
              },
            },
          ],
        },
        meta: meta(1),
      },
      'GET /reports/teacher': {
        data: {
          type: 'TEACHER',
          period: PERIOD,
          generatedAt: GENERATED,
          teacher: {
            id: TEACHER.id,
            name: TEACHER.name,
            schools: [{ id: SCHOOL.id, name: SCHOOL.name }],
          },
          groups: [],
        },
        meta: { page: 1, pageSize: 100, total: 0, totalPages: 0 },
      },
      'GET /reports/parents': {
        data: { type: 'PARENT_LIST', generatedAt: GENERATED, rows: [], totals: { parents: 0 } },
        meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
      },
      [`GET /groups/schools/${SCHOOL.id}`]: { data: [], meta: meta(0) },
      [`GET /students/schools/${SCHOOL.id}`]: { data: [], meta: meta(0) },
      [`GET /teachers/schools/${SCHOOL.id}`]: { data: [], meta: meta(0) },
      [`GET /parents/schools/${SCHOOL.id}`]: { data: [], meta: meta(0) },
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

test('the report pages fit every screen, in both directions', async ({ page }) => {
  // 20 full page loads (10 reports in both directions), each waiting for the network to settle:
  // more than the default 30 s when the four workers share a slower machine.
  test.slow();
  await signInAsSchoolManager(page);
  const paths = [
    '/school/reports',
    '/school/reports/attendance',
    '/school/reports/memorization',
    '/school/reports/evaluation',
    '/school/reports/payment',
    `/school/reports/group?groupId=${GROUP.id}`,
    `/school/reports/student?studentId=${STUDENT.id}`,
    `/school/reports/student-sessions?studentId=${STUDENT.id}`,
    `/school/reports/teacher?teacherId=${TEACHER.id}`,
    '/school/reports/parents',
  ];
  for (const direction of ['ltr', 'rtl'] as const) {
    if (direction === 'rtl') await switchToArabic(page);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Every request is mocked: once the network is idle, the report is on screen, not a skeleton.
      await page.waitForLoadState('networkidle');
      await expect(
        page.getByRole('status').filter({ hasText: /^(Loading…|جارٍ التحميل…)$/ }),
      ).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
    }
  }
});

test('from the sidebar to the school, then down to a group and a student, with the period kept', async ({
  page,
}) => {
  await signInAsSchoolManager(page);
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .last()
    .getByRole('link', { name: 'Reports' })
    .click();
  await expect(page).toHaveURL(/\/school\/reports$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Reports' })).toBeVisible();

  // The monthly subscriptions chart is drawn from the API's three months.
  const subscriptions = page.getByRole('region', { name: 'Subscriptions' });
  await expect(subscriptions.getByRole('img', { name: /October 2026/ })).toBeVisible();
  await expect(subscriptions.locator('.recharts-bar-rectangle').first()).toBeVisible();

  const request = page.waitForRequest(
    (candidate) =>
      candidate.url().includes('/reports/attendance?') &&
      new URL(candidate.url()).searchParams.get('period') === 'LAST_MONTH',
  );
  await page.getByRole('button', { name: 'Last month' }).click();
  const sent = new URL((await request).url()).searchParams;
  expect(sent.get('schoolId')).toBe(SCHOOL.id);
  await expect(page).toHaveURL(/period=LAST_MONTH/);

  await page.getByRole('link', { name: 'Open the Attendance report' }).click();
  await expect(page).toHaveURL(/\/school\/reports\/attendance\?period=LAST_MONTH$/);
  const rows = page.getByRole('table', { name: 'By person and group' });
  await expect(rows.or(page.getByRole('list', { name: 'By person and group' }))).toBeVisible();

  await page.getByRole('link', { name: GROUP.name }).first().click();
  await expect(page).toHaveURL(
    new RegExp(`/school/reports/group\\?period=LAST_MONTH&groupId=${GROUP.id}`),
  );
  await expect(page.getByRole('region', { name: GROUP.name })).toBeVisible();

  await page.getByRole('link', { name: STUDENT.name }).first().click();
  await expect(page).toHaveURL(
    new RegExp(`/school/reports/student\\?period=LAST_MONTH&studentId=${STUDENT.id}`),
  );
  await expect(page.getByRole('region', { name: STUDENT.name })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('downloads the attendance report file the API produces', async ({ page }) => {
  await signInAsSchoolManager(page);
  await page.goto('/school/reports/attendance');
  await expect(page.getByLabel('Totals')).toBeVisible();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'CSV' }).click();
  expect((await download).suggestedFilename()).toBe('attendance-report.csv');
});
