import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import {
  answerEveryWatch,
  coordsWithAccuracy,
  installGeolocation,
  type FakeCoords,
  type FakeGeolocation,
  type FakeGeolocationError,
} from '../setup/fake-geolocation';
import {
  attendanceRecord,
  batchResult,
  mySession,
  SESSION_FAJR_NOW,
  sessionAttendance,
  teacherAttendanceApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher, phase 3: attendance on the session page. The Teacher's check-in
 * (`POST /attendance/sessions/{id}/teacher/check-in`) and the students' batch
 * (`POST /attendance/sessions/{id}/students`), each with ONE GPS reading, while
 * the session is OPEN or IN_PROGRESS. Wednesday 2 December 2026, 17:50 in
 * Cairo: Al Fajr's 18:00 session is OPEN. The device's location is faked.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-fajr';
const READING = { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 };

let position: FakeCoords | FakeGeolocationError = coordsWithAccuracy(8);
let geo: FakeGeolocation;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
  // Every watch is answered at once with `position` (a reading, or an error).
  geo = installGeolocation();
  answerEveryWatch(geo, () => position);
});

afterEach(() => {
  vi.useRealTimers();
  position = coordsWithAccuracy(8);
});

function renderPage(overrides: Parameters<typeof teacherAttendanceApi>[0] = {}) {
  storeSession();
  const api = mockApi({
    ...teacherAttendanceApi(overrides),
    'POST /auth/refresh': ok(teacherTokens()),
  });
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [PAGE] });
  renderWithProviders(<RouterProvider router={router} />);
  return api;
}

async function attendanceRegion() {
  const region = await screen.findByRole('region', { name: 'Attendance' });
  await within(region).findByRole('region', { name: 'Students' });
  return region;
}

const omarPresent = attendanceRecord({ subjectId: 'student-omar', status: 'PRESENT' });
const yusufAbsent = attendanceRecord({ subjectId: 'student-yusuf', status: 'ABSENT' });

describe('teacher check-in', () => {
  it('checks the Teacher in with one GPS reading while the session is open', async () => {
    const user = userEvent.setup();
    const present = attendanceRecord({
      subjectType: 'TEACHER',
      subjectId: 'teacher-1',
      status: 'PRESENT',
    });
    const api = renderPage({
      'GET /attendance/sessions/session-fajr': [
        ok(sessionAttendance()),
        ok(sessionAttendance({ teacher: present })),
      ],
      'POST /attendance/sessions/session-fajr/teacher/check-in': ok(
        batchResult([{ record: present, outcome: 'RECORDED' }]),
      ),
    });
    const region = await attendanceRegion();

    const you = within(region).getByRole('region', { name: 'Your attendance' });
    expect(within(you).getByText('Not marked')).toBeInTheDocument();
    expect(
      within(you).getByText(/A teacher who has not checked in by the end/),
    ).toBeInTheDocument();
    expect(within(region).getByText(/^Open until 7:00\sPM\./)).toBeInTheDocument();

    await user.click(within(you).getByRole('button', { name: 'Check in' }));

    expect(await screen.findByText('You are checked in.')).toBeInTheDocument();
    expect(api.callsTo('POST /attendance/sessions/session-fajr/teacher/check-in')[0]?.body).toEqual(
      {
        gps: READING,
      },
    );
    await waitFor(() => expect(within(you).getByText('Present')).toBeInTheDocument());
    expect(within(you).queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument();
  });

  it('corrects an absent record by checking in, with the reason the API requires', async () => {
    const user = userEvent.setup();
    const absent = attendanceRecord({
      subjectType: 'TEACHER',
      subjectId: 'teacher-1',
      status: 'ABSENT',
      recordedByRole: 'SCHOOL_MANAGER',
      updatedByRole: 'SCHOOL_MANAGER',
    });
    const api = renderPage({
      'GET /attendance/sessions/session-fajr': ok(sessionAttendance({ teacher: absent })),
      'POST /attendance/sessions/session-fajr/teacher/check-in': ok(
        batchResult([{ record: { ...absent, status: 'PRESENT' }, outcome: 'CORRECTED' }]),
      ),
    });
    const you = within(await attendanceRegion()).getByRole('region', { name: 'Your attendance' });
    expect(within(you).getByText('Absent')).toBeInTheDocument();
    expect(within(you).getByText(/Marked by the school manager/)).toBeInTheDocument();

    await user.click(within(you).getByRole('button', { name: 'Check in' }));
    expect(
      await within(you).findByText('Enter why your attendance is corrected.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /attendance/sessions/session-fajr/teacher/check-in')).toHaveLength(0);

    await user.type(
      within(you).getByRole('textbox', { name: /Reason for the correction/ }),
      ' Arrived late ',
    );
    await user.click(within(you).getByRole('button', { name: 'Check in' }));
    await waitFor(() =>
      expect(
        api.callsTo('POST /attendance/sessions/session-fajr/teacher/check-in')[0]?.body,
      ).toEqual({
        gps: READING,
        reason: 'Arrived late',
      }),
    );
  });
});

describe('student attendance', () => {
  it('saves first markings together with one GPS reading, and reports the API outcome', async () => {
    const user = userEvent.setup();
    const api = renderPage({
      'GET /attendance/sessions/session-fajr': [
        ok(sessionAttendance()),
        ok(sessionAttendance({ students: [omarPresent, yusufAbsent] })),
      ],
      'POST /attendance/sessions/session-fajr/students': ok(
        batchResult([
          { record: omarPresent, outcome: 'RECORDED' },
          { record: yusufAbsent, outcome: 'RECORDED' },
        ]),
      ),
    });
    const region = await attendanceRegion();
    const students = within(region).getByRole('region', { name: 'Students' });
    expect(within(students).getByText('0 of 2 students marked')).toBeInTheDocument();

    const omar = within(students).getByRole('group', { name: 'Attendance of Omar Ahmed Mohamed' });
    await user.click(within(omar).getByRole('button', { name: 'Present' }));
    const yusuf = within(students).getByRole('group', { name: 'Attendance of Yusuf Karim Saleh' });
    await user.click(within(yusuf).getByRole('button', { name: 'Absent' }));
    expect(within(omar).getByRole('button', { name: 'Present' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // Nothing is sent before saving.
    expect(api.callsTo('POST /attendance/sessions/session-fajr/students')).toHaveLength(0);
    expect(within(students).getByText('2 changes not saved')).toBeInTheDocument();
    await user.click(within(students).getByRole('button', { name: 'Save attendance' }));

    expect(await screen.findByText('Attendance saved: 2 marked, 0 corrected.')).toBeInTheDocument();
    expect(api.callsTo('POST /attendance/sessions/session-fajr/students')[0]?.body).toEqual({
      gps: READING,
      records: [
        { studentId: 'student-omar', status: 'PRESENT' },
        { studentId: 'student-yusuf', status: 'ABSENT' },
      ],
    });
    await waitFor(() =>
      expect(within(students).getByText('2 of 2 students marked')).toBeInTheDocument(),
    );
    expect(within(students).queryByText(/not saved/)).not.toBeInTheDocument();
  });

  it('marks the rest present only when asked, and never re-sends a saved status', async () => {
    const user = userEvent.setup();
    const api = renderPage({
      'GET /attendance/sessions/session-fajr': ok(sessionAttendance({ students: [omarPresent] })),
      'POST /attendance/sessions/session-fajr/students': ok(
        batchResult([{ record: { ...yusufAbsent, status: 'PRESENT' }, outcome: 'RECORDED' }]),
      ),
    });
    const students = within(await attendanceRegion()).getByRole('region', { name: 'Students' });
    expect(within(students).getByText('1 of 2 students marked')).toBeInTheDocument();
    // Choosing Omar's saved status again is no change.
    const omar = within(students).getByRole('group', { name: 'Attendance of Omar Ahmed Mohamed' });
    await user.click(within(omar).getByRole('button', { name: 'Present' }));
    expect(within(students).queryByText(/not saved/)).not.toBeInTheDocument();

    await user.click(within(students).getByRole('button', { name: 'Mark the rest present' }));
    expect(within(students).getByText('1 change not saved')).toBeInTheDocument();
    await user.click(within(students).getByRole('button', { name: 'Save attendance' }));

    await waitFor(() =>
      expect(api.callsTo('POST /attendance/sessions/session-fajr/students')[0]?.body).toEqual({
        gps: READING,
        records: [{ studentId: 'student-yusuf', status: 'PRESENT' }],
      }),
    );
  });

  it('asks for a reason before sending a correction', async () => {
    const user = userEvent.setup();
    const api = renderPage({
      'GET /attendance/sessions/session-fajr': ok(sessionAttendance({ students: [omarPresent] })),
      'POST /attendance/sessions/session-fajr/students': ok(
        batchResult([{ record: { ...omarPresent, status: 'ABSENT' }, outcome: 'CORRECTED' }]),
      ),
    });
    const students = within(await attendanceRegion()).getByRole('region', { name: 'Students' });
    const omar = within(students).getByRole('group', { name: 'Attendance of Omar Ahmed Mohamed' });
    await user.click(within(omar).getByRole('button', { name: 'Absent' }));

    expect(within(students).getByText('Correction')).toBeInTheDocument();
    await user.click(within(students).getByRole('button', { name: 'Save attendance' }));
    expect(
      await within(students).findByText('Enter a reason for the corrected student.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /attendance/sessions/session-fajr/students')).toHaveLength(0);

    await user.type(
      within(students).getByRole('textbox', { name: 'Why is Omar Ahmed Mohamed corrected?' }),
      'Marked by mistake',
    );
    await user.click(within(students).getByRole('button', { name: 'Save attendance' }));
    expect(await screen.findByText('Attendance saved: 0 marked, 1 corrected.')).toBeInTheDocument();
    expect(api.callsTo('POST /attendance/sessions/session-fajr/students')[0]?.body).toEqual({
      gps: READING,
      records: [{ studentId: 'student-omar', status: 'ABSENT', reason: 'Marked by mistake' }],
    });
  });

  it('sends no reading less precise than 20 m, and says the best accuracy reached', async () => {
    const user = userEvent.setup();
    position = coordsWithAccuracy(35);
    const api = renderPage();
    const students = within(await attendanceRegion()).getByRole('region', { name: 'Students' });
    await user.click(
      within(
        within(students).getByRole('group', { name: 'Attendance of Omar Ahmed Mohamed' }),
      ).getByRole('button', {
        name: 'Present',
      }),
    );
    await user.click(within(students).getByRole('button', { name: 'Save attendance' }));

    expect(
      await within(students).findByText(
        /the best reading in 60 seconds was 35 m, and 20 m or better is needed/,
      ),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /attendance/sessions/session-fajr/students')).toHaveLength(0);
    expect(within(students).getByText('1 change not saved')).toBeInTheDocument();
    expect(geo.active).toBe(0);
  });

  it('shows the accuracy improving, sends the first reading within 20 m, then stops watching', async () => {
    const user = userEvent.setup();
    geo.onWatch = null; // This test plays the device itself.
    const api = renderPage();
    const you = within(await attendanceRegion()).getByRole('region', { name: 'Your attendance' });
    await user.click(within(you).getByRole('button', { name: 'Check in' }));

    expect(await within(you).findByText(/Waiting for the first GPS reading/)).toBeInTheDocument();
    await waitFor(() => expect(geo.active).toBe(1));
    act(() => geo.emit(coordsWithAccuracy(64)));
    expect(await within(you).findByText(/Best accuracy so far: 64 m/)).toBeInTheDocument();
    act(() => geo.emit(coordsWithAccuracy(27)));
    expect(await within(you).findByText(/Best accuracy so far: 27 m/)).toBeInTheDocument();
    // Another tap while acquiring starts no second watch.
    expect(within(you).getByRole('button', { name: 'Check in' })).toBeDisabled();
    act(() => geo.emit(coordsWithAccuracy(9)));

    await waitFor(() =>
      expect(api.callsTo('POST /attendance/sessions/session-fajr/teacher/check-in')).toHaveLength(
        1,
      ),
    );
    expect(api.callsTo('POST /attendance/sessions/session-fajr/teacher/check-in')[0]?.body).toEqual(
      { gps: { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 9 } },
    );
    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
    expect(geo.active).toBe(0);
    expect(within(you).queryByText(/Best accuracy so far/)).not.toBeInTheDocument();
  });

  it('stops acquiring on "Stop", sending nothing', async () => {
    const user = userEvent.setup();
    geo.onWatch = null;
    const api = renderPage();
    const you = within(await attendanceRegion()).getByRole('region', { name: 'Your attendance' });
    await user.click(within(you).getByRole('button', { name: 'Check in' }));
    await waitFor(() => expect(geo.active).toBe(1));
    act(() => geo.emit(coordsWithAccuracy(48)));

    await user.click(await within(you).findByRole('button', { name: 'Stop' }));
    expect(geo.active).toBe(0);
    expect(within(you).queryByText(/Best accuracy so far/)).not.toBeInTheDocument();
    expect(within(you).getByRole('button', { name: 'Check in' })).toBeEnabled();
    act(() => geo.emit(coordsWithAccuracy(5)));
    expect(api.callsTo('POST /attendance/sessions/session-fajr/teacher/check-in')).toHaveLength(0);
  });

  it('explains a blocked location and sends nothing', async () => {
    const user = userEvent.setup();
    position = 'PERMISSION_DENIED';
    const api = renderPage();
    const you = within(await attendanceRegion()).getByRole('region', { name: 'Your attendance' });
    await user.click(within(you).getByRole('button', { name: 'Check in' }));

    expect(await within(you).findByText(/Location access is blocked/)).toBeInTheDocument();
    expect(api.callsTo('POST /attendance/sessions/session-fajr/teacher/check-in')).toHaveLength(0);
  });

  it.each([
    [
      'SMART_GUARD_OUTSIDE_SCHOOL_GEOFENCE',
      'You need to be at the school (within 50 m) to do this.',
    ],
    [
      'SMART_GUARD_GPS_ACCURACY_TOO_LOW',
      'Your location isn’t precise enough (20 m or better is needed). Go outdoors or near a window, then try again.',
    ],
  ])('keeps the choices when Smart Guard refuses (%s)', async (code, message) => {
    const user = userEvent.setup();
    renderPage({ 'POST /attendance/sessions/session-fajr/students': apiError(422, code) });
    const students = within(await attendanceRegion()).getByRole('region', { name: 'Students' });
    await user.click(
      within(
        within(students).getByRole('group', { name: 'Attendance of Yusuf Karim Saleh' }),
      ).getByRole('button', {
        name: 'Absent',
      }),
    );
    await user.click(within(students).getByRole('button', { name: 'Save attendance' }));

    expect(await within(students).findByText(message)).toBeInTheDocument();
    expect(within(students).getByText('1 change not saved')).toBeInTheDocument();
  });

  it('reads the attendance again when another change happened at the same time', async () => {
    const user = userEvent.setup();
    const api = renderPage({
      'POST /attendance/sessions/session-fajr/students': apiError(
        409,
        'ATTENDANCE_CONCURRENT_CHANGE',
      ),
    });
    const students = within(await attendanceRegion()).getByRole('region', { name: 'Students' });
    await user.click(
      within(
        within(students).getByRole('group', { name: 'Attendance of Omar Ahmed Mohamed' }),
      ).getByRole('button', {
        name: 'Present',
      }),
    );
    await user.click(within(students).getByRole('button', { name: 'Save attendance' }));

    expect(
      await within(students).findByText(
        'This attendance changed at the same time elsewhere. Try again.',
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(api.callsTo('GET /attendance/sessions/session-fajr')).toHaveLength(2),
    );
  });

  it('shows a former member read only, without a name the API does not give', async () => {
    renderPage({
      'GET /attendance/sessions/session-fajr': ok(
        sessionAttendance({
          students: [attendanceRecord({ subjectId: 'student-left', status: 'ABSENT' })],
        }),
      ),
    });
    const students = within(await attendanceRegion()).getByRole('region', { name: 'Students' });
    const former = within(students)
      .getByText('A student of this school')
      .closest('li') as HTMLElement;
    expect(within(former).getByText('Left the group')).toBeInTheDocument();
    expect(within(former).getByText('Absent')).toBeInTheDocument();
    expect(within(former).queryByRole('group')).not.toBeInTheDocument();
  });
});

describe('attendance outside the window', () => {
  it.each([
    ['COMPLETED', 'The session has ended: attendance can no longer be recorded here.'],
    ['CANCELLED', 'This session was cancelled: attendance can no longer be recorded or corrected.'],
    ['SCHEDULED', 'Attendance opens 15 minutes before the session starts.'],
  ] as const)('a %s session shows its attendance read only', async (status, notice) => {
    renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, status })),
      'GET /attendance/sessions/session-fajr': ok(sessionAttendance({ students: [omarPresent] })),
    });
    const region = await attendanceRegion();

    expect(within(region).getByText(notice)).toBeInTheDocument();
    expect(within(region).getByText('Present')).toBeInTheDocument();
    expect(within(region).queryByRole('group')).not.toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument();
    expect(
      within(region).queryByRole('button', { name: 'Mark the rest present' }),
    ).not.toBeInTheDocument();
  });

  it('shows no attendance of another Teacher’s session and does not ask for it', async () => {
    const api = renderPage({
      'GET /sessions/session-fajr': ok(mySession({ ...SESSION_FAJR_NOW, teacherId: 'teacher-2' })),
    });
    const region = await screen.findByRole('region', { name: 'Attendance' });

    expect(
      await within(region).findByText(
        'Only the teacher assigned to this session records its attendance.',
      ),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /attendance/sessions/session-fajr')).toHaveLength(0);
  });
});

describe('a session covered by a substitute', () => {
  it('lets the substitute record it without checking in', async () => {
    renderPage({
      'GET /sessions/session-fajr': ok(
        mySession({
          ...SESSION_FAJR_NOW,
          teacherId: 'teacher-2',
          substituteTeacherId: 'teacher-1',
        }),
      ),
    });

    expect(await screen.findByText('You are covering this session')).toBeInTheDocument();
    const region = await attendanceRegion();
    expect(
      within(region).getByText(
        "You don't check in: the school manager's assignment counts as your attendance.",
      ),
    ).toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument();
    expect(within(region).getByRole('region', { name: 'Students' })).toBeInTheDocument();
  });

  it("tells the group's own teacher that a substitute records it, and asks for nothing", async () => {
    const api = renderPage({
      'GET /sessions/session-fajr': ok(
        mySession({ ...SESSION_FAJR_NOW, substituteTeacherId: 'teacher-2' }),
      ),
    });
    const region = await screen.findByRole('region', { name: 'Attendance' });

    expect(
      await within(region).findByText(/assigned another teacher to this session/),
    ).toBeInTheDocument();
    expect(screen.getByText('A substitute is covering this session')).toBeInTheDocument();
    expect(api.callsTo('GET /attendance/sessions/session-fajr')).toHaveLength(0);
  });
});

describe('attendance in Arabic', () => {
  it('reads right to left with the same controls', async () => {
    await changeLanguage('ar');
    renderPage();
    const region = await screen.findByRole('region', { name: 'الحضور' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await within(region).findByRole('button', { name: 'تسجيل حضوري' })).toBeInTheDocument();
    expect(
      within(region).getByRole('button', { name: 'تسجيل الباقين حاضرين' }),
    ).toBeInTheDocument();
  });
});
