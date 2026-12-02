import { expect, type Page } from '@playwright/test';

/*
 * The Teacher area on real browsers: a signed-in Teacher and every endpoint
 * the Teacher pages read, mocked with page.route() in Swagger shapes. The
 * browser clock is fixed at Wednesday 2 December 2026, 17:50 in Cairo.
 */

export const NOW = new Date('2026-12-02T15:50:00.000Z');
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

export const teacher = {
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

const students = [
  {
    studentId: 'student-omar',
    fullName: 'Omar Ahmed Mohamed Abdel Rahman',
    status: 'ACTIVE',
    assignedAt: '2026-10-01T08:00:00.000Z',
  },
  {
    studentId: 'student-yusuf',
    fullName: 'Yusuf Karim Saleh',
    status: 'INACTIVE',
    assignedAt: '2026-11-15T08:00:00.000Z',
  },
];

const groupSlots = schedule
  .filter((slot) => slot.groupId === 'group-fajr')
  .map((slot) => ({
    id: slot.id,
    groupId: slot.groupId,
    dayOfWeek: slot.dayOfWeek,
    startTime: slot.startTime,
    endTime: slot.endTime,
    status: 'ACTIVE',
    createdAt: '2026-09-01T08:00:00.000Z',
    createdBy: 'manager-1',
    retiredAt: null,
    retiredBy: null,
    retireReason: null,
    replacedBySlotId: null,
  }));

export async function signInAsTeacher(page: Page) {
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
      'GET /groups/group-fajr': { data: groups[0] },
      'GET /groups/group-fajr/students': {
        data: students,
        meta: { page: 1, pageSize: 20, total: students.length, totalPages: 1 },
      },
      'GET /group-schedules/group-fajr/slots': { data: groupSlots },
      'GET /sessions/groups/group-fajr': {
        data: sessions,
        meta: { page: 1, pageSize: 20, total: sessions.length, totalPages: 1 },
      },
      'GET /sessions/session-1': { data: sessions[0] },
      'GET /attendance/sessions/session-1': {
        data: { sessionId: 'session-1', teacher: null, students: [] },
      },
      'POST /attendance/sessions/session-1/students': {
        data: { sessionId: 'session-1', results: [] },
      },
      'POST /attendance/sessions/session-1/teacher/check-in': {
        data: { sessionId: 'session-1', results: [] },
      },
      'GET /students/student-omar': {
        data: {
          id: 'student-omar',
          schoolId: SCHOOL.id,
          fullName: 'Omar Ahmed Mohamed Abdel Rahman',
          joinDate: '2026-10-18',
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
  await page.getByLabel('Phone number').fill('01001234568');
  await page.getByLabel('Password', { exact: true }).fill('secret1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: teacher.name })).toBeVisible();
}
