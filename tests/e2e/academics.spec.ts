import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * School Manager phase 4 on real browsers (mobile, tablet, desktop projects):
 * a session's attendance and academic records, and a student's record. API
 * mocked with page.route() in the Swagger shapes; the attendance answer keeps
 * what the page marks, like the API would.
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

const META = { page: 1, pageSize: 20, total: 1, totalPages: 1 };
const DAY = {
  present: 0,
  absent: 0,
  pending: 0,
  total: 0,
  presentPercentage: 0,
  absentPercentage: 0,
};

const OPEN_SESSION = {
  ...SESSION,
  status: 'COMPLETED',
  startedAt: SESSION.scheduledStart,
  completedAt: SESSION.scheduledEnd,
  cancelledAt: null,
  cancelledBy: null,
  cancelSource: null,
  cancelReason: null,
};

const STUDENT = {
  id: MEMBER.studentId,
  schoolId: SCHOOL.id,
  organizationId: SCHOOL.organizationId,
  parentId: '5d8e2a14-7b36-4c09-9f21-a8c4e6b0d173',
  fullName: MEMBER.fullName,
  nationalId: '30001010123456',
  gender: 'MALE',
  joinDate: '2026-10-18',
  status: 'ACTIVE',
  address: { administrativeUnitId: null, villageName: null, since: '2026-09-01T08:00:00.000Z' },
  createdAt: '2026-10-18T08:00:00.000Z',
  updatedAt: '2026-10-18T08:00:00.000Z',
  groupId: GROUP.id,
  groupName: GROUP.name,
};

const RANGE = {
  request: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 40, direction: 'FORWARD' },
  first: { surah: 78, ayah: 1 },
  last: { surah: 78, ayah: 40 },
  segments: [{ surah: 78, firstAyah: 1, lastAyah: 40 }],
  ayahCount: 40,
};

function attendanceRecord(subjectType: 'STUDENT' | 'TEACHER', subjectId: string, status: string) {
  return {
    id: `att-${subjectId}`,
    sessionId: OPEN_SESSION.id,
    schoolId: SCHOOL.id,
    groupId: GROUP.id,
    subjectType,
    subjectId,
    status,
    occurrenceDate: OPEN_SESSION.occurrenceDate,
    scheduledStart: OPEN_SESSION.scheduledStart,
    recordedBy: session.user.id,
    recordedByRole: 'SCHOOL_MANAGER',
    recordedAt: '2026-11-30T16:10:00.000Z',
    updatedBy: session.user.id,
    updatedByRole: 'SCHOOL_MANAGER',
    updatedAt: '2026-11-30T16:10:00.000Z',
  };
}

const STUDY_RECORD = {
  id: 'mem-1',
  sessionId: OPEN_SESSION.id,
  schoolId: SCHOOL.id,
  groupId: GROUP.id,
  studentId: STUDENT.id,
  assignmentId: 'asg-1',
  range: RANGE,
  matchesAssignment: true,
  recordedBy: TEACHER.userId,
  recordedAt: '2026-11-30T16:40:00.000Z',
  updatedBy: TEACHER.userId,
  updatedAt: '2026-11-30T16:40:00.000Z',
};

const EVALUATION = {
  id: 'ev-1',
  sessionId: OPEN_SESSION.id,
  schoolId: SCHOOL.id,
  groupId: GROUP.id,
  studentId: STUDENT.id,
  occurrenceDate: OPEN_SESSION.occurrenceDate,
  scheduledStart: OPEN_SESSION.scheduledStart,
  scores: [
    {
      category: 'MEMORIZATION',
      score: 9.25,
      memorizationAssignmentId: 'asg-1',
      revisionAssignmentId: null,
    },
    {
      category: 'PERFORMANCE',
      score: 8,
      memorizationAssignmentId: null,
      revisionAssignmentId: null,
    },
    { category: 'TAJWEED', score: 6.5, memorizationAssignmentId: null, revisionAssignmentId: null },
  ],
  note: 'A long note from the teacher about the recitation of this session, to see how it wraps on small screens',
  recordedAt: '2026-11-30T16:55:00.000Z',
};

async function signInAsSchoolManager(page: Page) {
  // What the page marks is kept, so the next read shows it.
  const marks = new Map<string, ReturnType<typeof attendanceRecord>>();

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;
    const sessionPath = `/attendance/sessions/${OPEN_SESSION.id}`;

    if (request.method() === 'PUT' && path.startsWith(`${sessionPath}/`)) {
      const body = request.postDataJSON() as { status: string };
      const record = path.endsWith('/teacher')
        ? attendanceRecord('TEACHER', TEACHER.id, body.status)
        : attendanceRecord('STUDENT', path.split('/').at(-1) ?? '', body.status);
      const outcome = marks.has(record.subjectId) ? 'CORRECTED' : 'RECORDED';
      marks.set(record.subjectId, record);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            sessionId: OPEN_SESSION.id,
            results: [{ subjectId: record.subjectId, outcome, record }],
          },
        }),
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
      'GET /quran/surahs': {
        data: [{ number: 78, nameAr: 'النبأ', ayahCount: 40, firstGlobalPosition: 5673 }],
      },
      [`GET /groups/${GROUP.id}`]: { data: GROUP },
      [`GET /groups/${GROUP.id}/students`]: { data: [MEMBER], meta: META },
      [`GET /sessions/groups/${GROUP.id}`]: { data: [OPEN_SESSION], meta: META },
      [`GET /sessions/${OPEN_SESSION.id}`]: { data: OPEN_SESSION },
      [`GET /teachers/schools/${SCHOOL.id}`]: { data: [TEACHER], meta: META },
      [`GET ${sessionPath}`]: {
        data: {
          sessionId: OPEN_SESSION.id,
          teacher: marks.get(TEACHER.id) ?? null,
          students: [...marks.values()].filter((record) => record.subjectType === 'STUDENT'),
        },
      },
      [`GET /recitation/sessions/${OPEN_SESSION.id}`]: {
        data: {
          sessionId: OPEN_SESSION.id,
          memorization: {
            sessionId: OPEN_SESSION.id,
            scheduled: [],
            defined: [],
            records: [STUDY_RECORD],
          },
          revision: { sessionId: OPEN_SESSION.id, scheduled: [], defined: [], records: [] },
        },
      },
      [`GET /evaluations/sessions/${OPEN_SESSION.id}`]: {
        data: { sessionId: OPEN_SESSION.id, evaluations: [EVALUATION] },
      },
      [`GET /students/${STUDENT.id}`]: { data: STUDENT },
      [`GET /attendance/students/${STUDENT.id}`]: {
        data: [attendanceRecord('STUDENT', STUDENT.id, 'PRESENT')],
        meta: META,
      },
      [`GET /memorization/students/${STUDENT.id}/records`]: { data: [STUDY_RECORD], meta: META },
      [`GET /revision/students/${STUDENT.id}/records`]: { data: [], meta: { ...META, total: 0 } },
      [`GET /evaluations/students/${STUDENT.id}`]: { data: [EVALUATION], meta: META },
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

const SESSION_PATH = `/school/groups/${GROUP.id}/sessions/${OPEN_SESSION.id}`;
const RECORD_PATH = `/school/students/${STUDENT.id}/record`;

const PAGES: { path: string; ready: (page: Page) => Promise<void> }[] = [
  {
    path: SESSION_PATH,
    ready: (page) => expect(page.getByRole('link', { name: MEMBER.fullName })).toBeVisible(),
  },
  {
    path: `${SESSION_PATH}?tab=memorization`,
    ready: (page) => expect(page.getByText('النبأ 1 – 40').first()).toBeVisible(),
  },
  {
    path: `${SESSION_PATH}?tab=revision`,
    ready: (page) =>
      expect(
        page.getByRole('region', { name: /Recorded in this session|المسجّل في هذه الجلسة/ }),
      ).toBeVisible(),
  },
  {
    path: `${SESSION_PATH}?tab=evaluations`,
    ready: (page) => expect(page.getByText(EVALUATION.note)).toBeVisible(),
  },
  {
    path: RECORD_PATH,
    ready: (page) => expect(page.locator(`a[href="${SESSION_PATH}"]`).first()).toBeVisible(),
  },
  {
    path: `${RECORD_PATH}?tab=memorization`,
    ready: (page) => expect(page.getByText('النبأ 1 – 40')).toBeVisible(),
  },
  {
    path: `${RECORD_PATH}?tab=evaluations`,
    ready: (page) => expect(page.getByText(EVALUATION.note)).toBeVisible(),
  },
];

test('the session and record pages fit every screen, in both directions', async ({ page }) => {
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

test('a session is opened from its group and its attendance is marked, then corrected with a reason', async ({
  page,
}) => {
  await signInAsSchoolManager(page);
  await page.goto(`/school/groups/${GROUP.id}?tab=sessions`);
  await page.getByRole('link', { name: 'Nov 30, 2026' }).click();
  await expect(page).toHaveURL(new RegExp(`${SESSION_PATH}$`));
  await expect(page.getByText('0 of 1 students marked')).toBeVisible();

  const student = page.getByRole('group', { name: `Attendance of ${MEMBER.fullName}` });
  await student.getByRole('button', { name: 'Present' }).click();
  // The toast's own text (the live region also repeats it for screen readers).
  await expect(
    page.getByText(`${MEMBER.fullName} is marked Present.`, { exact: true }),
  ).toBeVisible();
  await expect(student.getByRole('button', { name: 'Present' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('1 of 1 students marked')).toBeVisible();

  await student.getByRole('button', { name: 'Absent' }).click();
  const dialog = page.getByRole('dialog', { name: `Correct the attendance of ${MEMBER.fullName}` });
  await dialog.getByLabel(/Reason/).fill('Left before the session started');
  await dialog.getByRole('button', { name: 'Save correction' }).click();
  await expect(dialog).toBeHidden();
  await expect(student.getByRole('button', { name: 'Absent' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expectNoHorizontalOverflow(page);
});

test("a student's record opens on attendance and moves through the academic tabs", async ({
  page,
}) => {
  await signInAsSchoolManager(page);
  await page.goto(RECORD_PATH);
  await expect(page.getByRole('heading', { level: 1, name: STUDENT.fullName })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Attendance' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByRole('tab', { name: 'Memorization' }).click();
  await expect(page).toHaveURL(/tab=memorization/);
  await expect(page.getByText('Matches the assignment')).toBeVisible();
  await page.getByRole('tab', { name: 'Revision' }).click();
  await expect(page.getByText('No revision recorded yet.')).toBeVisible();
  await page.getByRole('tab', { name: 'Evaluations' }).click();
  await expect(page.getByText('9.25 / 10')).toBeVisible();
});
