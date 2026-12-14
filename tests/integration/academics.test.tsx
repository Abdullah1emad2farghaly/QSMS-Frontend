import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import {
  assignment,
  attendanceRecord,
  evaluation,
  range,
  studyRecord,
} from '../setup/academic-fixtures';
import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeResponse } from '../setup/fake-api';
import { classSession, group, member, SURAHS } from '../setup/group-fixtures';
import {
  historyEntry,
  page,
  parent,
  PEOPLE_BASE,
  SCHOOL_1,
  SCHOOL_2,
  schoolManagerTokens,
  student,
  teacher,
} from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 4: a session's attendance (recorded or corrected one
 * subject at a time), its memorization, revision and evaluations (read-only),
 * and a student's attendance and academic record.
 */

type User = ReturnType<typeof userEvent.setup>;

const SESSION_PATH = '/school/groups/group-1/sessions/session-1';
const RECORD_PATH = '/school/students/student-1/record';
const FAJR = group();
const SESSION = classSession();
const OMAR = member();
const LAILA = member({
  studentId: 'student-2',
  fullName: 'Laila Ahmed Mohamed',
  assignedAt: '2026-09-20T08:00:00.000Z',
});
// Omar present (marked by the teacher), Yassin absent (has left the group since), Laila not marked.
const ATTENDANCE = {
  sessionId: 'session-1',
  teacher: null,
  students: [
    attendanceRecord(),
    attendanceRecord({ id: 'att-9', subjectId: 'student-9', status: 'ABSENT' }),
  ],
  substituteTeacherId: null,
};

const BASE = {
  ...PEOPLE_BASE,
  'POST /auth/refresh': ok(schoolManagerTokens()),
  'GET /quran/surahs': SURAHS,
};

function sessionPage(answers: Record<string, FakeResponse | FakeResponse[]> = {}) {
  return {
    ...BASE,
    'GET /groups/group-1': ok(FAJR),
    'GET /sessions/session-1': ok(SESSION),
    'GET /groups/group-1/students': page([OMAR, LAILA], 2, 1, 100),
    'GET /teachers/schools/school-1': page([teacher({ groupsCount: 1 })]),
    'GET /attendance/sessions/session-1': ok(ATTENDANCE),
    'GET /students/student-9': ok(student({ id: 'student-9', fullName: 'Yassin Samia Hassan' })),
    ...answers,
  };
}

/** The answer of a one-subject PUT: the record as it is now. */
const marked = (record: ReturnType<typeof attendanceRecord>, outcome = 'RECORDED') =>
  ok({ sessionId: 'session-1', results: [{ subjectId: record.subjectId, outcome, record }] });

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const toggle = (name: string) => screen.getByRole('group', { name: `Attendance of ${name}` });

async function choose(user: User, name: string, status: 'Present' | 'Absent') {
  await user.click(within(toggle(name)).getByRole('button', { name: status }));
}

describe('a session page', () => {
  it('shows the session, the class summary, the teacher and every student, including one who left the group', async () => {
    storeSession();
    const api = mockApi(sessionPage());
    renderApp(SESSION_PATH);

    expect(
      await screen.findByRole('heading', { level: 1, name: /November 30, 2026/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Al Fajr Circle' })).toHaveAttribute(
      'href',
      '/school/groups/group-1',
    );
    expect(await screen.findByText('Khaled Ahmed Hassan', { selector: 'li' })).toBeInTheDocument();
    expect(screen.getByText(/6:00.PM – 7:00.PM/)).toBeInTheDocument();
    expect(screen.getByText('Session', { selector: '[aria-current="page"]' })).toBeInTheDocument();

    const summary = await screen.findByRole('region', { name: 'Class attendance' });
    expect(within(summary).getByText('2 of 3 students marked')).toBeInTheDocument();

    const students = screen.getByRole('region', { name: 'Students' });
    expect(within(students).getByRole('link', { name: 'Omar Ahmed Mohamed' })).toHaveAttribute(
      'href',
      '/school/students/student-1/record',
    );
    expect(await within(students).findByText('Yassin Samia Hassan')).toBeInTheDocument();
    expect(within(students).getByText('Left the group')).toBeInTheDocument();
    expect(
      within(toggle('Omar Ahmed Mohamed')).getByRole('button', { name: 'Present' }),
    ).toHaveAttribute('aria-pressed', 'true');
    for (const status of ['Present', 'Absent']) {
      expect(
        within(toggle('Laila Ahmed Mohamed')).getByRole('button', { name: status }),
      ).toHaveAttribute('aria-pressed', 'false');
    }
    expect(within(students).getAllByText('Not marked yet')).toHaveLength(1);
    // The whole roster is read (every page of the group's students).
    expect(api.callsTo('GET /groups/group-1/students')[0]?.params).toMatchObject({
      pageSize: '100',
    });
    // Nothing the School Manager cannot do: no session actions, no recording of memorization.
    expect(screen.queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument();
  });

  it('records a first marking at once, without a reason, and shows it', async () => {
    const user = userEvent.setup();
    storeSession();
    const lailaPresent = attendanceRecord({
      id: 'att-2',
      subjectId: 'student-2',
      recordedBy: 'user-1',
      recordedByRole: 'SCHOOL_MANAGER',
      updatedBy: 'user-1',
      updatedByRole: 'SCHOOL_MANAGER',
    });
    const api = mockApi(
      sessionPage({
        'GET /attendance/sessions/session-1': [
          ok(ATTENDANCE),
          ok({ ...ATTENDANCE, students: [...ATTENDANCE.students, lailaPresent] }),
        ],
        'PUT /attendance/sessions/session-1/students/student-2': marked(lailaPresent),
      }),
    );
    renderApp(SESSION_PATH);

    await screen.findByRole('group', { name: 'Attendance of Laila Ahmed Mohamed' });
    await choose(user, 'Laila Ahmed Mohamed', 'Present');

    expect(await screen.findByText('Laila Ahmed Mohamed is marked Present.')).toBeInTheDocument();
    expect(api.callsTo('PUT /attendance/sessions/session-1/students/student-2')[0]?.body).toEqual({
      status: 'PRESENT',
    });
    await waitFor(() =>
      expect(
        within(toggle('Laila Ahmed Mohamed')).getByRole('button', { name: 'Present' }),
      ).toHaveAttribute('aria-pressed', 'true'),
    );
    expect(screen.getByText('3 of 3 students marked')).toBeInTheDocument();
    expect(screen.getAllByText(/Marked by the school manager/).length).toBeGreaterThan(0);
  });

  it('asks for a reason before correcting an existing record', async () => {
    const user = userEvent.setup();
    storeSession();
    const omarAbsent = attendanceRecord({
      status: 'ABSENT',
      updatedBy: 'user-1',
      updatedByRole: 'SCHOOL_MANAGER',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const api = mockApi(
      sessionPage({
        'GET /attendance/sessions/session-1': [
          ok(ATTENDANCE),
          ok({ ...ATTENDANCE, students: [omarAbsent, ATTENDANCE.students[1]] }),
        ],
        'PUT /attendance/sessions/session-1/students/student-1': marked(omarAbsent, 'CORRECTED'),
      }),
    );
    renderApp(SESSION_PATH);

    await screen.findByRole('group', { name: 'Attendance of Omar Ahmed Mohamed' });
    await choose(user, 'Omar Ahmed Mohamed', 'Absent');

    const dialog = await screen.findByRole('dialog', {
      name: 'Correct the attendance of Omar Ahmed Mohamed',
    });
    expect(within(dialog).getByText(/From Present to Absent/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    expect(
      await within(dialog).findByText('Enter the reason for the correction.'),
    ).toBeInTheDocument();
    expect(api.callsTo('PUT /attendance/sessions/session-1/students/student-1')).toHaveLength(0);

    await user.type(within(dialog).getByLabelText(/Reason/), 'Left before the session started');
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(api.callsTo('PUT /attendance/sessions/session-1/students/student-1')[0]?.body).toEqual({
      status: 'ABSENT',
      reason: 'Left before the session started',
    });
    expect(
      await screen.findByText('Omar Ahmed Mohamed is corrected to Absent.'),
    ).toBeInTheDocument();
  });

  it("records the teacher's attendance", async () => {
    const user = userEvent.setup();
    storeSession();
    const teacherPresent = attendanceRecord({
      id: 'att-t',
      subjectType: 'TEACHER',
      subjectId: 'teacher-1',
      recordedByRole: 'SCHOOL_MANAGER',
      updatedByRole: 'SCHOOL_MANAGER',
    });
    const api = mockApi(
      sessionPage({ 'PUT /attendance/sessions/session-1/teacher': marked(teacherPresent) }),
    );
    renderApp(SESSION_PATH);

    await screen.findByRole('group', { name: 'Attendance of Khaled Ahmed Hassan' });
    await choose(user, 'Khaled Ahmed Hassan', 'Present');

    await waitFor(() =>
      expect(api.callsTo('PUT /attendance/sessions/session-1/teacher')[0]?.body).toEqual({
        status: 'PRESENT',
      }),
    );
    expect(await screen.findByText('Khaled Ahmed Hassan is marked Present.')).toBeInTheDocument();
  });

  describe('a substitute teacher', () => {
    const MONA = teacher({
      id: 'teacher-2',
      userId: 'user-22',
      name: 'Mona Adel Fathy',
      phone: '+201005556667',
      groupsCount: 0,
    });
    const minutesFromNow = (minutes: number) =>
      new Date(Date.now() + minutes * 60_000).toISOString();
    // In progress now: a substitute can be assigned or removed.
    const LIVE = classSession({
      status: 'IN_PROGRESS',
      scheduledStart: minutesFromNow(-10),
      scheduledEnd: minutesFromNow(50),
      completedAt: null,
    });
    const teacherRecord = (status: 'PRESENT' | 'ABSENT') =>
      attendanceRecord({
        id: 'att-t',
        subjectType: 'TEACHER',
        subjectId: 'teacher-1',
        status,
        recordedByRole: 'SCHOOL_MANAGER',
        updatedByRole: 'SCHOOL_MANAGER',
      });
    const teachers = page([teacher({ groupsCount: 1 }), MONA]);

    it('assigns another teacher of the school, recording the group teacher absent', async () => {
      const user = userEvent.setup();
      storeSession();
      const covered = {
        ...ATTENDANCE,
        teacher: teacherRecord('ABSENT'),
        substituteTeacherId: 'teacher-2',
      };
      const api = mockApi(
        sessionPage({
          'GET /sessions/session-1': ok(LIVE),
          'GET /teachers/schools/school-1': teachers,
          'GET /attendance/sessions/session-1': [ok(ATTENDANCE), ok(covered)],
          'POST /attendance/sessions/session-1/substitute': [
            apiError(409, 'CLASS_SESSION_SUBSTITUTE_BUSY'),
            ok({
              sessionId: 'session-1',
              groupTeacherId: 'teacher-1',
              substituteTeacherId: 'teacher-2',
              groupTeacherAttendance: teacherRecord('ABSENT'),
            }),
          ],
        }),
      );
      renderApp(SESSION_PATH);

      const teacherSection = await screen.findByRole('region', { name: 'Teacher' });
      expect(await within(teacherSection).findByText('No substitute')).toBeInTheDocument();
      await user.click(within(teacherSection).getByRole('button', { name: 'Assign a substitute' }));

      const dialog = await screen.findByRole('dialog', {
        name: 'Assign a substitute for this session',
      });
      expect(
        within(dialog).getByText('Khaled Ahmed Hassan is recorded absent for this session.'),
      ).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: 'Assign substitute' }));
      expect(
        await within(dialog).findByText('Choose the teacher who will cover the session.'),
      ).toBeInTheDocument();
      expect(api.callsTo('POST /attendance/sessions/session-1/substitute')).toHaveLength(0);

      // The group's own teacher is not offered.
      await user.click(within(dialog).getByLabelText('Substitute teacher'));
      expect(screen.queryByRole('option', { name: /Khaled Ahmed Hassan/ })).not.toBeInTheDocument();
      await user.click(await screen.findByRole('option', { name: /Mona Adel Fathy/ }));
      await user.type(within(dialog).getByLabelText(/Reason/), 'The teacher did not come');
      await user.click(within(dialog).getByRole('button', { name: 'Assign substitute' }));

      await waitFor(() =>
        expect(within(dialog).getByLabelText('Substitute teacher')).toHaveAccessibleDescription(
          expect.stringContaining('This teacher has another session at the same time.'),
        ),
      );
      await user.click(within(dialog).getByRole('button', { name: 'Assign substitute' }));

      expect(
        await screen.findByText('Mona Adel Fathy is covering this session.'),
      ).toBeInTheDocument();
      expect(api.callsTo('POST /attendance/sessions/session-1/substitute')[1]?.body).toEqual({
        teacherId: 'teacher-2',
        reason: 'The teacher did not come',
      });
      expect(await within(teacherSection).findByText('Mona Adel Fathy')).toBeInTheDocument();
      expect(within(teacherSection).getByText('Substitute')).toBeInTheDocument();
      expect(
        within(toggle('Khaled Ahmed Hassan')).getByRole('button', { name: 'Absent' }),
      ).toHaveAttribute('aria-pressed', 'true');
    });

    it('removes the substitute when the group teacher arrives, recording them present', async () => {
      const user = userEvent.setup();
      storeSession();
      const covered = {
        ...ATTENDANCE,
        teacher: teacherRecord('ABSENT'),
        substituteTeacherId: 'teacher-2',
      };
      const api = mockApi(
        sessionPage({
          'GET /sessions/session-1': ok({ ...LIVE, substituteTeacherId: 'teacher-2' }),
          'GET /teachers/schools/school-1': teachers,
          'GET /attendance/sessions/session-1': [
            ok(covered),
            ok({ ...ATTENDANCE, teacher: teacherRecord('PRESENT') }),
          ],
          'POST /attendance/sessions/session-1/substitute/remove': ok({
            sessionId: 'session-1',
            groupTeacherId: 'teacher-1',
            substituteTeacherId: null,
            groupTeacherAttendance: teacherRecord('PRESENT'),
          }),
        }),
      );
      renderApp(SESSION_PATH);

      // The header says who covers the session.
      expect(await screen.findByText('Covered by Mona Adel Fathy')).toBeInTheDocument();
      const teacherSection = screen.getByRole('region', { name: 'Teacher' });
      await user.click(
        await within(teacherSection).findByRole('button', { name: 'Remove substitute' }),
      );
      const dialog = await screen.findByRole('dialog', {
        name: 'Remove Mona Adel Fathy as substitute?',
      });
      await user.click(within(dialog).getByRole('button', { name: 'Remove substitute' }));

      expect(
        await screen.findByText(
          'Khaled Ahmed Hassan is back on this session and recorded present.',
        ),
      ).toBeInTheDocument();
      expect(api.callsTo('POST /attendance/sessions/session-1/substitute/remove')[0]?.body).toEqual(
        { reason: null },
      );
      expect(await within(teacherSection).findByText('No substitute')).toBeInTheDocument();
    });

    it('is not offered outside the window the API allows', async () => {
      storeSession();
      mockApi(
        sessionPage({
          'GET /sessions/session-1': ok(
            classSession({
              scheduledStart: minutesFromNow(-180),
              scheduledEnd: minutesFromNow(-120),
            }),
          ),
          'GET /teachers/schools/school-1': teachers,
        }),
      );
      renderApp(SESSION_PATH);

      const teacherSection = await screen.findByRole('region', { name: 'Teacher' });
      expect(
        await within(teacherSection).findByText(/Substitutes can no longer be changed/),
      ).toBeInTheDocument();
      expect(
        within(teacherSection).getByRole('button', { name: 'Assign a substitute' }),
      ).toBeDisabled();
    });
  });

  it('explains a refusal and shows the attendance again as it is now', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      sessionPage({
        'PUT /attendance/sessions/session-1/students/student-2': apiError(
          422,
          'ATTENDANCE_STUDENT_NOT_IN_GROUP',
        ),
      }),
    );
    renderApp(SESSION_PATH);

    await screen.findByRole('group', { name: 'Attendance of Laila Ahmed Mohamed' });
    await choose(user, 'Laila Ahmed Mohamed', 'Absent');

    expect(await screen.findByText('Laila Ahmed Mohamed could not be marked.')).toBeInTheDocument();
    expect(screen.getByText(/is not in the group now/)).toBeInTheDocument();
    await waitFor(() =>
      expect(api.callsTo('GET /attendance/sessions/session-1').length).toBeGreaterThan(1),
    );
  });

  it('filters the roster by status', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(sessionPage());
    renderApp(SESSION_PATH);

    const students = await screen.findByRole('region', { name: 'Students' });
    await within(students).findByRole('link', { name: 'Laila Ahmed Mohamed' });
    await user.click(within(students).getByRole('button', { name: /^Not marked/ }));

    expect(within(students).getByRole('link', { name: 'Laila Ahmed Mohamed' })).toBeInTheDocument();
    expect(
      within(students).queryByRole('link', { name: 'Omar Ahmed Mohamed' }),
    ).not.toBeInTheDocument();
  });

  it('cannot be marked once the session is cancelled', async () => {
    storeSession();
    mockApi(
      sessionPage({
        'GET /sessions/session-1': ok(
          classSession({
            status: 'CANCELLED',
            cancelSource: 'TEACHER',
            cancelReason: 'Teacher was ill',
            cancelledAt: '2026-11-30T10:00:00.000Z',
          }),
        ),
      }),
    );
    renderApp(SESSION_PATH);

    expect(
      await screen.findByText('Cancelled by the teacher: Teacher was ill'),
    ).toBeInTheDocument();
    expect(await screen.findByText(/attendance can no longer be recorded/)).toBeInTheDocument();
    for (const button of within(toggle('Laila Ahmed Mohamed')).getAllByRole('button')) {
      expect(button).toBeDisabled();
    }
  });

  it.each([
    ['a session of another school', ok(classSession({ schoolId: 'school-2' }))],
    ['a session of another group', ok(classSession({ groupId: 'group-2' }))],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 CLASS_SESSION_NOT_FOUND', apiError(404, 'CLASS_SESSION_NOT_FOUND')],
  ])('shows nothing of %s', async (_case, answer) => {
    storeSession();
    const api = mockApi({
      ...sessionPage({ 'GET /sessions/session-1': answer }),
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
    });
    renderApp(SESSION_PATH);

    expect(
      await screen.findByRole('heading', { name: 'This session is not available' }),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /attendance/sessions/session-1')).toHaveLength(0);
  });

  it('shows what was scheduled, recorded and set for the next session (memorization, read-only)', async () => {
    storeSession();
    mockApi(
      sessionPage({
        'GET /recitation/sessions/session-1': ok({
          sessionId: 'session-1',
          memorization: {
            sessionId: 'session-1',
            scheduled: [assignment()],
            defined: [
              assignment({
                id: 'asg-2',
                definedInSessionId: 'session-1',
                status: 'CANCELLED',
                range: range({
                  first: { surah: 78, ayah: 17 },
                  last: { surah: 78, ayah: 30 },
                  segments: [{ surah: 78, firstAyah: 17, lastAyah: 30 }],
                  ayahCount: 14,
                }),
              }),
            ],
            records: [
              studyRecord(),
              studyRecord({
                id: 'mem-2',
                studentId: 'student-2',
                matchesAssignment: false,
                range: range({
                  last: { surah: 78, ayah: 10 },
                  segments: [{ surah: 78, firstAyah: 1, lastAyah: 10 }],
                  ayahCount: 10,
                }),
              }),
            ],
          },
          revision: { sessionId: 'session-1', scheduled: [], defined: [], records: [] },
        }),
      }),
    );
    renderApp(`${SESSION_PATH}?tab=memorization`);

    const scheduled = await screen.findByRole('region', { name: 'Scheduled for this session' });
    expect(await within(scheduled).findByText('النبأ 1 – 16')).toBeInTheDocument();
    expect(within(scheduled).getByText('The whole group')).toBeInTheDocument();
    expect(within(scheduled).getByText('16 ayahs')).toBeInTheDocument();

    const recorded = screen.getByRole('region', { name: 'Recorded in this session' });
    expect(within(recorded).getByText('Matches the assignment')).toBeInTheDocument();
    expect(within(recorded).getByText('Different from the assignment')).toBeInTheDocument();
    expect(within(recorded).getByText('Laila Ahmed Mohamed')).toBeInTheDocument();

    const next = screen.getByRole('region', { name: 'Set for the next session' });
    expect(within(next).getByText('النبأ 17 – 30')).toBeInTheDocument();
    expect(within(next).getByText('Cancelled')).toBeInTheDocument();
    // Read-only: no way to set or record memorization here.
    expect(screen.queryByRole('button', { name: /assign|record/i })).not.toBeInTheDocument();
  });

  it('shows the evaluations with their scores and note (read-only)', async () => {
    storeSession();
    mockApi(
      sessionPage({
        'GET /evaluations/sessions/session-1': ok({
          sessionId: 'session-1',
          evaluations: [evaluation()],
        }),
      }),
    );
    renderApp(`${SESSION_PATH}?tab=evaluations`);

    expect(await screen.findByText('8.5 / 10')).toBeInTheDocument();
    expect(screen.getByText('7 / 10')).toBeInTheDocument();
    expect(screen.getByText('Tajweed')).toBeInTheDocument();
    expect(screen.getByText('Steady progress this week')).toBeInTheDocument();
    expect(screen.queryByText('Performance')).not.toBeInTheDocument();
  });

  it('is reached from the sessions of a group', async () => {
    storeSession();
    mockApi({
      ...sessionPage(),
      'GET /sessions/groups/group-1': page([SESSION]),
    });
    renderApp('/school/groups/group-1?tab=sessions');

    expect(await screen.findByRole('link', { name: 'Nov 30, 2026' })).toHaveAttribute(
      'href',
      SESSION_PATH,
    );
  });
});

describe("a student's record", () => {
  function recordPage(answers: Record<string, FakeResponse | FakeResponse[]> = {}) {
    return {
      ...BASE,
      'GET /students/student-1': ok(student({ groupId: 'group-1', groupName: 'Al Fajr Circle' })),
      'GET /groups/group-1': ok(FAJR),
      'GET /attendance/students/student-1': page([
        attendanceRecord(),
        attendanceRecord({
          id: 'att-0',
          sessionId: 'session-0',
          status: 'ABSENT',
          occurrenceDate: '2026-11-23',
          scheduledStart: '2026-11-23T16:00:00.000Z',
          updatedBy: 'user-1',
          updatedByRole: 'SCHOOL_MANAGER',
          updatedAt: '2026-11-24T08:00:00.000Z',
        }),
      ]),
      ...answers,
    };
  }

  it('lists the attendance, newest session first, with corrections and links to the sessions', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(recordPage());
    const router = renderApp(RECORD_PATH);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('2 records')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Nov 30, 2026/ })).toHaveAttribute(
      'href',
      SESSION_PATH,
    );
    expect(screen.getByText('Corrected by the school manager')).toBeInTheDocument();
    expect(screen.getAllByText('Al Fajr Circle').length).toBeGreaterThan(0);
    expect(api.callsTo('GET /attendance/students/student-1')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-scheduledStart',
    });

    await user.click(screen.getByLabelText('Order'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(api.callsTo('GET /attendance/students/student-1').at(-1)?.params).toMatchObject({
        sort: 'scheduledStart',
      }),
    );
    expect(router.state.location.search).toContain('sort=scheduledStart');
  });

  it('reads each history only when its tab is opened', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      recordPage({
        'GET /memorization/students/student-1/records': page([studyRecord()]),
        'GET /evaluations/students/student-1': page([evaluation()]),
      }),
    );
    const router = renderApp(RECORD_PATH);
    await screen.findByText('2 records');
    expect(api.callsTo('GET /memorization/students/student-1/records')).toHaveLength(0);

    await user.click(screen.getByRole('tab', { name: 'Memorization' }));
    expect(await screen.findByText('النبأ 1 – 16')).toBeInTheDocument();
    expect(screen.getByText('Matches the assignment')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=memorization');

    await user.click(screen.getByRole('tab', { name: 'Evaluations' }));
    expect(await screen.findByText('8.5 / 10')).toBeInTheDocument();
    expect(api.callsTo('GET /revision/students/student-1/records')).toHaveLength(0);
  });

  it("is reached from the student's page", async () => {
    storeSession();
    mockApi({
      ...BASE,
      'GET /students/student-1': ok(student()),
      'GET /students/student-1/history': ok([historyEntry()]),
      'GET /parents/parent-1': ok(parent()),
    });
    renderApp('/school/students/student-1');

    expect(await screen.findByRole('link', { name: 'Attendance and records' })).toHaveAttribute(
      'href',
      RECORD_PATH,
    );
  });

  it('shows nothing of a student of another school', async () => {
    storeSession();
    const api = mockApi({
      ...recordPage({ 'GET /students/student-1': ok(student({ schoolId: 'school-2' })) }),
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
    });
    renderApp(RECORD_PATH);

    expect(
      await screen.findByRole('heading', { name: 'This student is not available' }),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /attendance/students/student-1')).toHaveLength(0);
  });

  it('is refreshed after a correction in a session', async () => {
    const user = userEvent.setup();
    storeSession();
    const omarAbsent = attendanceRecord({
      status: 'ABSENT',
      updatedBy: 'user-1',
      updatedByRole: 'SCHOOL_MANAGER',
      updatedAt: '2026-12-01T08:00:00.000Z',
    });
    const api = mockApi({
      ...recordPage(),
      ...sessionPage({
        'PUT /attendance/sessions/session-1/students/student-1': marked(omarAbsent, 'CORRECTED'),
      }),
      'GET /students/student-1': ok(student({ groupId: 'group-1', groupName: 'Al Fajr Circle' })),
    });
    const router = renderApp(RECORD_PATH);
    await screen.findByText('2 records');
    expect(api.callsTo('GET /attendance/students/student-1')).toHaveLength(1);

    await router.navigate(SESSION_PATH);
    await screen.findByRole('group', { name: 'Attendance of Omar Ahmed Mohamed' });
    await choose(user, 'Omar Ahmed Mohamed', 'Absent');
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/Reason/), 'Recorded by mistake');
    await user.click(within(dialog).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await router.navigate(RECORD_PATH);
    await waitFor(() =>
      expect(api.callsTo('GET /attendance/students/student-1').length).toBeGreaterThan(1),
    );
  });
});

describe('academics: access, language and theme', () => {
  it.each([SESSION_PATH, RECORD_PATH])('keeps another active role out of %s', async (path) => {
    const org = entity('ORGANIZATION', 'org-1', null, 'Al Furqan Foundation');
    const session = {
      roles: ['ORGANIZATION_MANAGER'],
      activeRole: 'ORGANIZATION_MANAGER',
      entityKind: 'ORGANIZATION' as const,
      availableEntities: [org],
      activeEntity: org,
    };
    storeSession(session);
    const api = mockApi({ ...PEOPLE_BASE, 'POST /auth/refresh': ok(tokens(session)) });
    renderApp(path);

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(
      api.calls.some((call) =>
        /^\/(attendance|memorization|revision|evaluations|sessions)/.test(call.path),
      ),
    ).toBe(false);
  });

  it('reads in Arabic, right to left, in the dark theme', async () => {
    await changeLanguage('ar');
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi(sessionPage());
      renderApp(SESSION_PATH);

      expect(await screen.findByRole('tab', { name: 'الحضور' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
      expect(document.documentElement).toHaveAttribute('dir', 'rtl');
      expect(document.documentElement).toHaveClass('dark');
      const omar = await screen.findByRole('group', { name: 'حضور Omar Ahmed Mohamed' });
      expect(within(omar).getByRole('button', { name: 'حاضر' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByText('سُجّل 2 من 3 طالب')).toBeInTheDocument();
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });
});
