import { expect, type Page } from '@playwright/test';

/*
 * The Parent area on real browsers: a signed-in Parent (who acts in no
 * entity) and every endpoint the Parent pages read, mocked with page.route()
 * in Swagger shapes.
 */

export const NOW = new Date('2026-12-02T15:50:00.000Z');
const HOUR = 3_600_000;
const SCHOOL_ID = '9a4e7c21-6d03-4b58-8e1f-0c2d5b7a3f64';
const ORGANIZATION_ID = '7c1d5e93-2b8a-4f60-a1d4-9e3b6c0f8a21';

const session = {
  tokenType: 'Bearer',
  accessToken: 'e2e-access',
  accessTokenExpiresAt: new Date(NOW.getTime() + 24 * HOUR).toISOString(),
  refreshToken: 'e2e-refresh',
  refreshTokenExpiresAt: new Date(NOW.getTime() + 720 * HOUR).toISOString(),
  user: {
    id: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
    phone: '+201001234567',
    fullName: 'Ahmed Mohamed Ali',
  },
  mustChangePassword: false,
  roles: ['PARENT'],
  activeRole: 'PARENT',
  schoolId: null,
  entityKind: null,
  activeEntity: null,
  availableEntities: [],
  autoSelected: false,
  selectionRequired: false,
};

const address = {
  administrativeUnitId: 'unit-7',
  villageName: 'Barmasha',
  since: '2026-09-01T08:00:00.000Z',
};

export const parent = {
  id: '5d8e2a14-7b36-4c09-9f21-a8c4e6b0d173',
  userId: session.user.id,
  organizationId: ORGANIZATION_ID,
  name: 'Ahmed Mohamed Ali',
  phone: '+201001234567',
  address,
  schoolIds: [SCHOOL_ID],
  createdAt: '2026-09-01T08:00:00.000Z',
  updatedAt: '2026-09-01T08:00:00.000Z',
};

function child(
  id: string,
  fullName: string,
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED',
  groupName: string | null,
) {
  return {
    id,
    schoolId: SCHOOL_ID,
    organizationId: ORGANIZATION_ID,
    parentId: parent.id,
    fullName,
    nationalId: '30001010123456',
    gender: 'MALE',
    joinDate: '2026-10-18',
    status,
    address,
    createdAt: '2026-10-18T08:00:00.000Z',
    updatedAt: '2026-10-18T08:00:00.000Z',
    groupId: groupName === null ? null : `group-${id}`,
    groupName,
  };
}

const children = [
  child(
    'student-omar',
    'Omar Ahmed Mohamed Abdel Rahman',
    'ACTIVE',
    'Al Fajr Circle — the long name of the dawn memorization circle',
  ),
  child('student-yusuf', 'Yusuf Ahmed Mohamed', 'ACTIVE', null),
];

function slot(id: string, dayOfWeek: string, startTime: string, endTime: string) {
  return {
    id,
    groupId: 'group-student-omar',
    dayOfWeek,
    startTime,
    endTime,
    status: 'ACTIVE',
    createdAt: '2026-09-01T08:00:00.000Z',
    createdBy: '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
    retiredAt: null,
    retiredBy: null,
    retireReason: null,
    replacedBySlotId: null,
  };
}

/** Omar's STUDENT report as a Parent receives it: every section but subscriptions. */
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

const omarReport = {
  type: 'STUDENT',
  period: { kind: 'THIS_MONTH', startDate: '2026-12-01', endDate: '2026-12-31' },
  generatedAt: '2026-12-02T10:00:00.000Z',
  student: {
    id: 'student-omar',
    name: children[0]?.fullName,
    schoolId: SCHOOL_ID,
    schoolName: 'Al-Huda Quran School',
    joinDate: '2026-10-18',
  },
  effectiveStartDate: '2026-12-01',
  sections: {
    attendance: {
      rows: [
        {
          groupId: 'group-student-omar',
          groupName: children[0]?.groupName,
          present: 6,
          absent: 1,
          total: 7,
        },
      ],
      totals: { present: 6, absent: 1, total: 7 },
    },
    memorization: {
      rows: [],
      totals: { records: 0, fulfilled: 0, notFulfilled: 0, unscheduled: 0 },
    },
    revision: { rows: [], totals: { records: 0, fulfilled: 0, notFulfilled: 0, unscheduled: 0 } },
    evaluations: {
      rows: [],
      totals: {
        evaluations: 0,
        scores: {
          MEMORIZATION: { count: 0, average: null },
          REVISION: { count: 0, average: null },
          PERFORMANCE: { count: 0, average: null },
          TAJWEED: { count: 0, average: null },
        },
      },
    },
    examResults: { counts: { examined: 0, absent: 0, total: 0 }, rows: [] },
    groupHistory: {
      rows: [
        {
          groupId: 'group-student-omar',
          groupName: children[0]?.groupName,
          from: '2026-12-01',
          to: null,
          current: true,
        },
      ],
    },
  },
};

/** The account's notifications, as the API renders them (one in Arabic, a long one). */
const notifications = [
  {
    id: 'n-1',
    type: 'EXAM_RESULT_RECORDED',
    title: 'Exam result recorded',
    body: 'Omar scored 24.5 out of 30 in the exam of 28 November. A long sentence that must wrap on a narrow phone screen without scrolling sideways.',
    data: { examId: 'exam-1' },
    readAt: null,
    createdAt: '2026-12-02T15:00:00.000Z',
  },
  {
    id: 'n-2',
    type: 'GROUP_STUDENT_MOVED',
    title: 'نُقل عمر إلى مجموعة أخرى',
    body: 'نُقل عمر من حلقة الفجر إلى حلقة النور.',
    data: null,
    readAt: null,
    createdAt: '2026-12-01T09:00:00.000Z',
  },
];

export async function signInAsParent(page: Page) {
  await page.clock.setFixedTime(NOW);
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;
    const answers: Record<string, { data: unknown; meta?: unknown }> = {
      'POST /auth/login': { data: session },
      'POST /auth/refresh': { data: session },
      'GET /parents/me': { data: parent },
      'GET /students/mine': {
        data: children,
        meta: { page: 1, pageSize: 100, total: children.length, totalPages: 1 },
      },
      'GET /students/student-omar': { data: children[0] },
      'GET /groups/group-student-omar': {
        data: {
          id: 'group-student-omar',
          schoolId: SCHOOL_ID,
          name: children[0]?.groupName,
          teacherName: 'Khaled Ahmed Hassan',
        },
      },
      'GET /group-schedules/group-student-omar/slots': {
        data: [
          slot('slot-sat', 'SATURDAY', '16:00', '17:00'),
          slot('slot-wed', 'WEDNESDAY', '18:00', '19:00'),
        ],
      },
      'GET /attendance/students/student-omar': {
        data: [
          {
            id: 'att-1',
            sessionId: 'session-1',
            schoolId: SCHOOL_ID,
            groupId: 'group-student-omar',
            subjectType: 'STUDENT',
            subjectId: 'student-omar',
            status: 'PRESENT',
            occurrenceDate: '2026-11-30',
            scheduledStart: '2026-11-30T16:00:00.000Z',
            recordedBy: '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
            recordedByRole: 'TEACHER',
            recordedAt: '2026-11-30T16:05:00.000Z',
            updatedBy: '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
            updatedByRole: 'TEACHER',
            updatedAt: '2026-11-30T16:05:00.000Z',
          },
        ],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      'GET /quran/surahs': {
        data: [{ number: 78, nameAr: 'النبأ', ayahCount: 40, firstGlobalPosition: 5673 }],
      },
      'GET /memorization/students/student-omar/records': {
        data: [
          {
            id: 'mem-1',
            sessionId: 'session-1',
            schoolId: SCHOOL_ID,
            groupId: 'group-student-omar',
            studentId: 'student-omar',
            assignmentId: 'asg-1',
            range: {
              request: {
                start: { surah: 78, ayah: 1 },
                unit: 'AYAHS',
                amount: 16,
                direction: 'FORWARD',
              },
              first: { surah: 78, ayah: 1 },
              last: { surah: 78, ayah: 16 },
              segments: [{ surah: 78, firstAyah: 1, lastAyah: 16 }],
              ayahCount: 16,
            },
            matchesAssignment: true,
            recordedBy: '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
            recordedAt: '2026-11-30T16:40:00.000Z',
            updatedBy: '0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e',
            updatedAt: '2026-11-30T16:40:00.000Z',
          },
        ],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      'GET /evaluations/students/student-omar': {
        data: [
          {
            id: 'ev-1',
            sessionId: 'session-1',
            schoolId: SCHOOL_ID,
            groupId: 'group-student-omar',
            studentId: 'student-omar',
            occurrenceDate: '2026-11-30',
            scheduledStart: '2026-11-30T16:00:00.000Z',
            scores: [
              {
                category: 'MEMORIZATION',
                score: 8.5,
                memorizationAssignmentId: 'asg-1',
                revisionAssignmentId: null,
              },
              {
                category: 'TAJWEED',
                score: 7,
                memorizationAssignmentId: null,
                revisionAssignmentId: null,
              },
            ],
            note: 'Steady progress this week, with a long note that must wrap on a narrow phone screen',
            recordedAt: '2026-11-30T16:55:00.000Z',
          },
        ],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      'GET /exams/schedule': {
        data: [
          {
            id: 'exam-2',
            schoolId: SCHOOL_ID,
            status: 'SCHEDULED',
            wholeSchool: false,
            startAt: '2026-12-12T07:00:00.000Z',
            endAt: '2026-12-12T09:00:00.000Z',
          },
        ],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      'GET /exams/students/student-omar': {
        data: [
          {
            exam: {
              id: 'exam-1',
              schoolId: SCHOOL_ID,
              status: 'ENDED',
              wholeSchool: true,
              startAt: '2026-11-28T07:00:00.000Z',
              endAt: '2026-11-28T09:00:00.000Z',
              questionCount: 3,
              maxScore: 10,
            },
            outcome: 'EXAMINED',
            result: {
              scores: [9, 8.5, 7],
              total: 24.5,
              maxTotal: 30,
              recordedAt: '2026-11-28T08:30:00.000Z',
            },
          },
        ],
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      'GET /reports/parent': {
        data: {
          type: 'PARENT',
          period: omarReport.period,
          generatedAt: omarReport.generatedAt,
          parent: {
            id: parent.id,
            name: parent.name,
            children: [{ id: 'student-omar', name: children[0]?.fullName }],
          },
          childReports: [omarReport],
        },
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      'GET /reports/student': {
        data: omarReport,
        meta: { page: 1, pageSize: 20, total: 0, totalPages: 1 },
      },
      'GET /reports/student/sessions': {
        data: {
          type: 'STUDENT_SESSIONS',
          period: omarReport.period,
          generatedAt: omarReport.generatedAt,
          student: omarReport.student,
          effectiveStartDate: omarReport.effectiveStartDate,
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
        meta: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      'GET /notifications/unread-count': { data: { unreadCount: 2 } },
      'GET /notifications': {
        data: notifications,
        meta: { page: 1, pageSize: 20, total: notifications.length, totalPages: 1 },
      },
      'GET /notifications/push-subscriptions': { data: { items: [] } },
      'GET /notifications/push/public-key': { data: { publicKey: 'aGVsbG8' } },
      'GET /administrative-units/unit-7': {
        data: {
          id: 'unit-7',
          code: null,
          name: 'Qalyub',
          divisionType: { id: 'dt-2', code: 'MARKAZ', name: 'Markaz', pluralName: 'Marakiz' },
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
  await expect(page.getByRole('heading', { level: 1, name: parent.name })).toBeVisible();
}
