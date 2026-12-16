import { ok, type FakeResponse } from './fake-api';

/*
 * Report answers for the School Manager's reports, shaped like the Swagger
 * 0.77.2 schemas, with the SCHOOL ids of the people fixtures (`school-1` is
 * the active school, `school-2` another school the same manager runs).
 * Test data only.
 */

export const PERIOD = { kind: 'THIS_MONTH', startDate: '2026-12-01', endDate: '2026-12-31' };
const generatedAt = '2026-12-02T10:00:00.000Z';
export const pageMeta = (total: number, page = 1, pageSize = 20) => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});

const score = (average: number | null, count: number) => ({ count, average });
export const evaluationFigures = (evaluations: number, tajweed: number | null = 6) => ({
  evaluations,
  scores: {
    MEMORIZATION: score(7.5, evaluations),
    REVISION: score(8.25, evaluations),
    PERFORMANCE: score(null, 0),
    TAJWEED: score(tajweed, tajweed === null ? 0 : evaluations),
  },
});

const counts = (present: number, absent: number) => ({
  present,
  absent,
  total: present + absent,
});
const fulfilment = (fulfilled: number, notFulfilled: number, unscheduled: number) => ({
  records: fulfilled + notFulfilled + unscheduled,
  fulfilled,
  notFulfilled,
  unscheduled,
});

export function attendanceReport(groupName = 'Al Fajr Circle'): FakeResponse {
  return ok({
    type: 'ATTENDANCE',
    period: PERIOD,
    generatedAt,
    rows: [
      {
        subjectType: 'STUDENT',
        subjectId: 'student-1',
        subjectName: 'Omar Ahmed Mohamed',
        schoolId: 'school-1',
        schoolName: 'Al Noor School',
        groupId: 'group-1',
        groupName,
        ...counts(18, 2),
      },
      {
        subjectType: 'STUDENT',
        subjectId: 'student-2',
        subjectName: 'Hoda Samia Hassan',
        schoolId: 'school-1',
        schoolName: 'Al Noor School',
        groupId: 'group-1',
        groupName,
        ...counts(15, 5),
      },
      {
        subjectType: 'TEACHER',
        subjectId: 'teacher-1',
        subjectName: 'Hassan Ali Mahmoud',
        schoolId: 'school-1',
        schoolName: 'Al Noor School',
        groupId: 'group-1',
        groupName,
        ...counts(19, 1),
      },
    ],
    totals: { students: counts(33, 7), teachers: counts(19, 1) },
  });
}

export function fulfilmentReport(
  type: 'MEMORIZATION' | 'REVISION',
  page = 1,
  total = 1,
  studentName = 'Omar Ahmed Mohamed',
): FakeResponse {
  return ok(
    {
      type,
      period: PERIOD,
      generatedAt,
      rows: [
        {
          studentId: 'student-1',
          studentName,
          schoolId: 'school-1',
          schoolName: 'Al Noor School',
          groupId: 'group-1',
          groupName: 'Al Fajr Circle',
          ...fulfilment(9, 2, 1),
        },
      ],
      // `totals` cover every row of the report, not only this page.
      totals: fulfilment(90, 20, 10),
    },
    pageMeta(total, page),
  );
}

export function evaluationReport(): FakeResponse {
  return ok(
    {
      type: 'EVALUATION',
      period: PERIOD,
      generatedAt,
      rows: [
        {
          studentId: 'student-1',
          studentName: 'Omar Ahmed Mohamed',
          schoolId: 'school-1',
          schoolName: 'Al Noor School',
          groupId: 'group-1',
          groupName: 'Al Fajr Circle',
          ...evaluationFigures(4),
        },
      ],
      totals: evaluationFigures(12),
    },
    pageMeta(1),
  );
}

const paymentRow = (month: string, paid: number, unpaid: number, waived: number) => ({
  schoolId: 'school-1',
  schoolName: 'Al Noor School',
  month,
  paid,
  unpaid,
  waived,
  subscriptions: paid + unpaid + waived,
  paymentsRecorded: paid + 1,
  paymentsReversed: 1,
});

export function paymentReport(
  rows = [paymentRow('2026-11', 30, 8, 2), paymentRow('2026-12', 12, 26, 2)],
): FakeResponse {
  const sum = (
    key: 'paid' | 'unpaid' | 'waived' | 'subscriptions' | 'paymentsRecorded' | 'paymentsReversed',
  ) => rows.reduce((total, row) => total + row[key], 0);
  return ok({
    type: 'PAYMENT',
    period: PERIOD,
    generatedAt,
    rows,
    totals: {
      paid: sum('paid'),
      unpaid: sum('unpaid'),
      waived: sum('waived'),
      subscriptions: sum('subscriptions'),
      paymentsRecorded: sum('paymentsRecorded'),
      paymentsReversed: sum('paymentsReversed'),
    },
  });
}

export const EMPTY_PAYMENT = paymentReport([]);

export function studentReportData(schoolId = 'school-1') {
  return {
    type: 'STUDENT',
    period: PERIOD,
    generatedAt,
    student: {
      id: schoolId === 'school-1' ? 'student-1' : 'student-9',
      name: schoolId === 'school-1' ? 'Omar Ahmed Mohamed' : 'Karim Adel Fathy',
      schoolId,
      schoolName: schoolId === 'school-1' ? 'Al Noor School' : 'Al Huda School',
      joinDate: '2026-09-01',
    },
    effectiveStartDate: '2026-12-01',
    sections: {
      attendance: {
        rows: [{ groupId: 'group-1', groupName: 'Al Fajr Circle', ...counts(18, 2) }],
        totals: counts(18, 2),
      },
      memorization: {
        rows: [{ groupId: 'group-1', groupName: 'Al Fajr Circle', ...fulfilment(8, 1, 1) }],
        totals: fulfilment(8, 1, 1),
      },
      revision: { rows: [], totals: fulfilment(0, 0, 0) },
      evaluations: {
        rows: [{ groupId: 'group-1', groupName: 'Al Fajr Circle', ...evaluationFigures(4) }],
        totals: evaluationFigures(4),
      },
      examResults: {
        counts: { examined: 1, absent: 0, total: 1 },
        rows: [
          {
            examId: 'exam-1',
            examDate: '2026-12-10',
            startAt: '2026-12-10T08:00:00.000Z',
            groupId: 'group-1',
            groupName: 'Al Fajr Circle',
            outcome: 'EXAMINED',
            questionCount: 2,
            maxScorePerQuestion: 5,
            scores: [4, 3.5],
            total: 7.5,
            maxTotal: 10,
          },
        ],
      },
      subscriptions: {
        statusAsOf: generatedAt,
        rows: [{ month: '2026-12', status: 'UNPAID' }],
        totals: { paid: 0, unpaid: 1, waived: 0, total: 1 },
      },
      groupHistory: {
        rows: [
          {
            groupId: 'group-1',
            groupName: 'Al Fajr Circle',
            from: '2026-12-01',
            to: null,
            current: true,
          },
        ],
      },
    },
  };
}

export const studentReport = (schoolId = 'school-1') =>
  ok(studentReportData(schoolId), pageMeta(1));

/** A range as the API computes it (0.91.0 `StudentSessionsReport`). */
const sessionRange = (surah: number, first: number, last: number) => ({
  unit: 'AYAHS',
  first: { surah, ayah: first },
  last: { surah, ayah: last },
  segments: [{ surah, firstAyah: first, lastAyah: last }],
  ayahCount: last - first + 1,
});

/**
 * `GET /reports/student/sessions` (0.91.0): Omar's sessions, oldest first —
 * one evaluated with a recitation that matched and one that did not, one
 * absent with nothing recorded, and one still in progress.
 */
export function studentSessionsData(schoolId = 'school-1') {
  const { student, effectiveStartDate } = studentReportData(schoolId);
  const session = (id: string, date: string) => ({
    sessionId: id,
    date,
    scheduledStart: `${date}T16:00:00.000Z`,
    scheduledEnd: `${date}T17:00:00.000Z`,
    sessionStatus: 'COMPLETED',
    groupId: 'group-1',
    groupName: 'Al Fajr Circle',
    teacherId: 'teacher-1',
    teacherName: 'Mahmoud Ali Hassan',
  });
  return {
    type: 'STUDENT_SESSIONS',
    period: PERIOD,
    generatedAt,
    student,
    effectiveStartDate,
    rows: [
      {
        ...session('session-1', '2026-12-05'),
        attendance: 'PRESENT',
        memorization: {
          assigned: [{ assignmentId: 'assignment-1', range: sessionRange(78, 1, 5) }],
          recited: [
            {
              recordId: 'record-1',
              assignmentId: 'assignment-1',
              range: sessionRange(78, 1, 5),
              matchesAssignment: true,
            },
          ],
        },
        revision: {
          assigned: [{ assignmentId: 'assignment-2', range: sessionRange(67, 1, 10) }],
          recited: [
            {
              recordId: 'record-2',
              assignmentId: 'assignment-2',
              range: sessionRange(67, 1, 6),
              matchesAssignment: false,
            },
          ],
        },
        evaluation: {
          scores: { MEMORIZATION: 9, REVISION: 7.5, PERFORMANCE: null, TAJWEED: 8 },
          note: 'Review the end of Al-Mulk',
        },
      },
      {
        ...session('session-2', '2026-12-07'),
        attendance: 'ABSENT',
        memorization: {
          assigned: [{ assignmentId: 'assignment-3', range: sessionRange(78, 6, 10) }],
          recited: [],
        },
        revision: { assigned: [], recited: [] },
        evaluation: null,
      },
      {
        ...session('session-3', '2026-12-09'),
        sessionStatus: 'IN_PROGRESS',
        attendance: null,
        memorization: { assigned: [], recited: [] },
        revision: { assigned: [], recited: [] },
        evaluation: null,
      },
    ],
  };
}

export const studentSessionsReport = (schoolId = 'school-1', total = 3) =>
  ok(studentSessionsData(schoolId), pageMeta(total));

export function groupReport(schoolId = 'school-1'): FakeResponse {
  return ok(
    {
      type: 'GROUP',
      period: PERIOD,
      generatedAt,
      group: {
        id: 'group-1',
        name: 'Al Fajr Circle',
        schoolId,
        schoolName: 'Al Noor School',
        learningMode: 'IN_PERSON',
        status: 'ACTIVE',
        teacherName: 'Hassan Ali Mahmoud',
      },
      students: [
        {
          studentId: 'student-1',
          name: 'Omar Ahmed Mohamed',
          effectiveStartDate: '2026-12-01',
          attendance: counts(18, 2),
          memorization: fulfilment(8, 1, 1),
          revision: fulfilment(4, 0, 0),
          evaluations: evaluationFigures(4),
          exams: { examined: 1, absent: 0, total: 1 },
        },
      ],
      totals: {
        students: 25,
        attendance: counts(400, 50),
        memorization: fulfilment(80, 10, 5),
        revision: fulfilment(40, 0, 0),
        evaluations: evaluationFigures(60),
        exams: { examined: 20, absent: 5, total: 25 },
      },
      teacherAttendance: counts(19, 1),
    },
    pageMeta(25),
  );
}

const stint = (groupId: string, groupName: string, schoolId: string, schoolName: string) => ({
  groupId,
  groupName,
  schoolId,
  schoolName,
  learningMode: 'IN_PERSON',
  taughtFrom: '2026-12-01',
  taughtTo: '2026-12-31',
  stillTeaching: true,
  teacherAttendance: counts(19, 1),
  students: 12,
  attendance: counts(200, 20),
  memorization: fulfilment(80, 15, 5),
  revision: fulfilment(35, 5, 0),
  evaluations: evaluationFigures(30),
  exams: { examined: 10, absent: 2, total: 12 },
});

/**
 * One page of a TEACHER report. `elsewhere` adds a stint (and a school) of
 * `school-2`, another school the same manager runs.
 */
export function teacherReportPage(
  page: number,
  totalPages: number,
  { elsewhere = false }: { elsewhere?: boolean } = {},
): FakeResponse {
  const groups =
    page === 1
      ? [stint('group-1', 'Al Fajr Circle', 'school-1', 'Al Noor School')]
      : elsewhere
        ? [stint('group-9', 'Al Huda Circle', 'school-2', 'Al Huda School')]
        : [stint('group-2', 'Al Noor Circle', 'school-1', 'Al Noor School')];
  return ok(
    {
      type: 'TEACHER',
      period: PERIOD,
      generatedAt,
      teacher: {
        id: 'teacher-1',
        name: 'Hassan Ali Mahmoud',
        schools: [
          { id: 'school-1', name: 'Al Noor School' },
          ...(elsewhere ? [{ id: 'school-2', name: 'Al Huda School' }] : []),
        ],
      },
      groups,
    },
    { page, pageSize: 100, total: totalPages, totalPages },
  );
}

/** A PARENT report (every child on one page); `elsewhere` adds a child of `school-2`. */
export function parentReport({ elsewhere = false }: { elsewhere?: boolean } = {}): FakeResponse {
  const children = [
    studentReportData('school-1'),
    ...(elsewhere ? [studentReportData('school-2')] : []),
  ];
  return ok(
    {
      type: 'PARENT',
      period: PERIOD,
      generatedAt,
      parent: {
        id: 'parent-1',
        name: 'Ahmed Mohamed Ali',
        children: children.map((child) => ({ id: child.student.id, name: child.student.name })),
      },
      childReports: children,
    },
    { page: 1, pageSize: 100, total: children.length, totalPages: 1 },
  );
}

export function parentsListReport(page = 1, total = 1): FakeResponse {
  return ok(
    {
      type: 'PARENT_LIST',
      generatedAt,
      rows: [
        {
          parentId: 'parent-1',
          name: 'Ahmed Mohamed Ali',
          phone: '+201001112223',
          schools: [{ schoolId: 'school-1', schoolName: 'Al Noor School' }],
          children: [
            {
              studentId: 'student-1',
              name: 'Omar Ahmed Mohamed',
              schoolId: 'school-1',
              schoolName: 'Al Noor School',
            },
          ],
          childrenCount: 1,
        },
      ],
      totals: { parents: total },
    },
    pageMeta(total, page),
  );
}
