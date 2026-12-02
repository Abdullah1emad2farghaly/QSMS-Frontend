import { ok, type FakeResponse } from './fake-api';

/* Report answers shaped like the Swagger 0.73.0 schemas. Test data only. */

const period = { kind: 'THIS_MONTH', startDate: '2026-11-01', endDate: '2026-11-30' };
const generatedAt = '2026-11-30T10:00:00.000Z';
const meta = (total: number, page = 1, totalPages = Math.max(1, Math.ceil(total / 20))) => ({
  page,
  pageSize: 20,
  total,
  totalPages,
});

export const scores = (average: number | null, count: number) => ({ count, average });
const evaluation = (evaluations: number) => ({
  evaluations,
  scores: {
    MEMORIZATION: scores(7.5, evaluations),
    REVISION: scores(8.25, evaluations),
    PERFORMANCE: scores(null, 0),
    TAJWEED: scores(6, evaluations),
  },
});

export function paymentReport(
  schoolName = 'Al Noor School',
  overrides: Record<string, unknown> = {},
): FakeResponse {
  return ok({
    type: 'PAYMENT',
    period,
    generatedAt,
    rows: [
      {
        schoolId: 's-1',
        schoolName,
        month: '2026-11',
        paid: 30,
        unpaid: 8,
        waived: 2,
        subscriptions: 40,
        paymentsRecorded: 31,
        paymentsReversed: 1,
      },
    ],
    totals: {
      paid: 30,
      unpaid: 8,
      waived: 2,
      subscriptions: 40,
      paymentsRecorded: 31,
      paymentsReversed: 1,
    },
    ...overrides,
  });
}

export const EMPTY_PAYMENT = ok({
  type: 'PAYMENT',
  period,
  generatedAt,
  rows: [],
  totals: {
    paid: 0,
    unpaid: 0,
    waived: 0,
    subscriptions: 0,
    paymentsRecorded: 0,
    paymentsReversed: 0,
  },
});

export function memorizationReport(page: number, total: number, studentName: string): FakeResponse {
  return ok(
    {
      type: 'MEMORIZATION',
      period,
      generatedAt,
      rows: [
        {
          studentId: `st-${page}`,
          studentName,
          schoolId: 's-1',
          schoolName: 'Al Noor School',
          groupId: 'g-1',
          groupName: 'Al Fajr Circle',
          records: 12,
          fulfilled: 9,
          notFulfilled: 2,
          unscheduled: 1,
        },
      ],
      totals: { records: 120, fulfilled: 90, notFulfilled: 20, unscheduled: 10 },
    },
    meta(total, page),
  );
}

export const STUDENT_REPORT = ok(
  {
    type: 'STUDENT',
    period,
    generatedAt,
    student: {
      id: 'st-1',
      name: 'Yusuf Omar Said',
      schoolId: 's-1',
      schoolName: 'Al Noor School',
      joinDate: '2026-09-01',
    },
    effectiveStartDate: '2026-11-01',
    sections: {
      attendance: {
        rows: [{ groupId: 'g-1', groupName: 'Al Fajr Circle', present: 18, absent: 2, total: 20 }],
        totals: { present: 18, absent: 2, total: 20 },
      },
      memorization: {
        rows: [
          {
            groupId: 'g-1',
            groupName: 'Al Fajr Circle',
            records: 10,
            fulfilled: 8,
            notFulfilled: 1,
            unscheduled: 1,
          },
        ],
        totals: { records: 10, fulfilled: 8, notFulfilled: 1, unscheduled: 1 },
      },
      revision: {
        rows: [],
        totals: { records: 0, fulfilled: 0, notFulfilled: 0, unscheduled: 0 },
      },
      evaluations: {
        rows: [{ groupId: 'g-1', groupName: 'Al Fajr Circle', ...evaluation(4) }],
        totals: evaluation(4),
      },
      examResults: {
        counts: { examined: 1, absent: 1, total: 2 },
        rows: [
          {
            examId: 'ex-1',
            examDate: '2026-11-10',
            startAt: '2026-11-10T08:00:00.000Z',
            groupId: 'g-1',
            groupName: 'Al Fajr Circle',
            outcome: 'EXAMINED',
            questionCount: 2,
            maxScorePerQuestion: 5,
            scores: [4, 3.5],
            total: 7.5,
            maxTotal: 10,
          },
          {
            examId: 'ex-2',
            examDate: '2026-11-20',
            startAt: '2026-11-20T08:00:00.000Z',
            groupId: 'g-1',
            groupName: 'Al Fajr Circle',
            outcome: 'ABSENT',
            questionCount: 2,
            maxScorePerQuestion: 5,
            scores: [],
            total: null,
            maxTotal: 10,
          },
        ],
      },
      subscriptions: {
        statusAsOf: generatedAt,
        rows: [{ month: '2026-11', status: 'UNPAID' }],
        totals: { paid: 0, unpaid: 1, waived: 0, total: 1 },
      },
      groupHistory: {
        rows: [
          {
            groupId: 'g-1',
            groupName: 'Al Fajr Circle',
            from: '2026-11-01',
            to: null,
            current: true,
          },
        ],
      },
    },
  },
  meta(2),
);

export const GROUP_REPORT = ok(
  {
    type: 'GROUP',
    period,
    generatedAt,
    group: {
      id: 'g-1',
      name: 'Al Fajr Circle',
      schoolId: 's-1',
      schoolName: 'Al Noor School',
      learningMode: 'IN_PERSON',
      status: 'ACTIVE',
      teacherName: 'Hassan Ali Mahmoud',
    },
    students: [
      {
        studentId: 'st-1',
        name: 'Yusuf Omar Said',
        effectiveStartDate: '2026-11-01',
        attendance: { present: 18, absent: 2, total: 20 },
        memorization: { records: 10, fulfilled: 8, notFulfilled: 1, unscheduled: 1 },
        revision: { records: 4, fulfilled: 4, notFulfilled: 0, unscheduled: 0 },
        evaluations: evaluation(4),
        exams: { examined: 1, absent: 1, total: 2 },
      },
    ],
    totals: {
      students: 1,
      attendance: { present: 18, absent: 2, total: 20 },
      memorization: { records: 10, fulfilled: 8, notFulfilled: 1, unscheduled: 1 },
      revision: { records: 4, fulfilled: 4, notFulfilled: 0, unscheduled: 0 },
      evaluations: evaluation(4),
      exams: { examined: 1, absent: 1, total: 2 },
    },
    teacherAttendance: { present: 19, absent: 1, total: 20 },
  },
  meta(1),
);

export const TEACHER_REPORT = ok(
  {
    type: 'TEACHER',
    period,
    generatedAt,
    teacher: {
      id: 't-1',
      name: 'Hassan Ali Mahmoud',
      schools: [{ id: 's-1', name: 'Al Noor School' }],
    },
    groups: [
      {
        groupId: 'g-1',
        groupName: 'Al Fajr Circle',
        schoolId: 's-1',
        schoolName: 'Al Noor School',
        learningMode: 'IN_PERSON',
        taughtFrom: '2026-11-01',
        taughtTo: '2026-11-30',
        stillTeaching: true,
        teacherAttendance: { present: 19, absent: 1, total: 20 },
        students: 12,
        attendance: { present: 200, absent: 20, total: 220 },
        memorization: { records: 100, fulfilled: 80, notFulfilled: 15, unscheduled: 5 },
        revision: { records: 40, fulfilled: 35, notFulfilled: 5, unscheduled: 0 },
        evaluations: evaluation(30),
        exams: { examined: 10, absent: 2, total: 12 },
      },
    ],
  },
  meta(1),
);

/** `ParentListReport` (0.74.0): one page of Parents; `totals.parents` counts them all. */
export function parentsReport(
  page: number,
  total: number,
  name: string | null,
  parentId = `p-${page}`,
): FakeResponse {
  return ok(
    {
      type: 'PARENT_LIST',
      generatedAt,
      rows: [
        {
          parentId,
          name,
          phone: '+201001234567',
          schools: [{ schoolId: 's-1', schoolName: 'Al Noor School' }],
          children: [
            {
              studentId: 'st-1',
              name: 'Yusuf Omar Said',
              schoolId: 's-1',
              schoolName: 'Al Noor School',
            },
            {
              studentId: 'st-2',
              name: 'Maryam Omar Said',
              schoolId: 's-1',
              schoolName: 'Al Noor School',
            },
          ],
          childrenCount: 2,
        },
      ],
      totals: { parents: total },
    },
    meta(total, page),
  );
}

export const EMPTY_PARENTS = ok(
  { type: 'PARENT_LIST', generatedAt, rows: [], totals: { parents: 0 } },
  { page: 1, pageSize: 20, total: 0, totalPages: 0 },
);

/** `ParentReport`: the Parent, every child listed, and the STUDENT report of each child of the page. */
export function parentReport(): FakeResponse {
  const student = (STUDENT_REPORT.body as { data: Record<string, unknown> }).data;
  return ok(
    {
      type: 'PARENT',
      period,
      generatedAt,
      parent: {
        id: 'p-1',
        name: 'Omar Said Abdel Rahman',
        children: [
          { id: 'st-1', name: 'Yusuf Omar Said' },
          { id: 'st-2', name: null },
        ],
      },
      childReports: [student],
    },
    meta(2),
  );
}
