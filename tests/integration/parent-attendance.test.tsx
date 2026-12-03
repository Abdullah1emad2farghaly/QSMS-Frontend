import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { attendanceRecord } from '../setup/academic-fixtures';
import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import { parentChildApi, parentTokens } from '../setup/parent-fixtures';
import { page } from '../setup/people-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Parent, phase 3: a child's attendance (`GET /attendance/students/{id}`),
 * one page at a time, in the child's "Attendance" tab.
 */

const ATTENDANCE_PATH = '/parent/children/student-1?tab=attendance';

/** Omar (in Al Fajr now): present in his current group, absent (corrected) in an earlier one. */
const OMAR_ATTENDANCE = [
  attendanceRecord({ groupId: 'group-fajr' }),
  attendanceRecord({
    id: 'att-0',
    sessionId: 'session-0',
    groupId: 'group-old',
    status: 'ABSENT',
    occurrenceDate: '2026-11-23',
    scheduledStart: '2026-11-23T16:00:00.000Z',
    updatedBy: 'user-1',
    updatedByRole: 'SCHOOL_MANAGER',
    updatedAt: '2026-11-24T08:00:00.000Z',
  }),
];

function attendanceApi(overrides: Parameters<typeof parentChildApi>[0] = {}) {
  return {
    ...parentChildApi({
      'GET /attendance/students/student-1': page(OMAR_ATTENDANCE),
      ...overrides,
    }),
    'POST /auth/refresh': ok(parentTokens()),
  };
}

function renderApp(path = ATTENDANCE_PATH) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("a child's attendance", () => {
  it('lists the sessions newest first, with their group and corrections, and changes the order', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(attendanceApi());
    const router = renderApp();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Attendance' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByText('2 records')).toBeInTheDocument();

    const list = screen.getByRole('list', { name: 'Attendance' });
    const [recent, earlier] = within(list).getAllByRole('listitem');
    expect(recent).toHaveTextContent('Nov 30, 2026');
    expect(recent).toHaveTextContent(/6:00\sPM · Al Fajr Circle/);
    expect(recent).toHaveTextContent('Present');
    expect(earlier).toHaveTextContent('Nov 23, 2026');
    expect(earlier).toHaveTextContent('An earlier group');
    expect(earlier).toHaveTextContent('Absent');
    expect(earlier).toHaveTextContent('Corrected by the school manager');
    // A Parent has no session permission: nothing links to a session.
    expect(within(list).queryByRole('link')).not.toBeInTheDocument();

    expect(api.callsTo('GET /attendance/students/student-1')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-scheduledStart',
    });
    // The overview's group and schedule are not read while another tab is open.
    expect(api.callsTo('GET /groups/group-fajr')).toHaveLength(0);
    expect(api.callsTo('GET /group-schedules/group-fajr/slots')).toHaveLength(0);

    await user.click(screen.getByLabelText('Order'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));
    await waitFor(() =>
      expect(api.callsTo('GET /attendance/students/student-1').at(-1)?.params).toMatchObject({
        sort: 'scheduledStart',
      }),
    );
    expect(router.state.location.search).toContain('sort=scheduledStart');
    expect(router.state.location.search).toContain('tab=attendance');
  });

  it('opens from the overview and reads the attendance only then', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(attendanceApi());
    const router = renderApp('/parent/children/student-1');

    expect(await screen.findByRole('region', { name: 'Weekly schedule' })).toBeInTheDocument();
    expect(api.callsTo('GET /attendance/students/student-1')).toHaveLength(0);

    await user.click(screen.getByRole('tab', { name: 'Attendance' }));
    expect(await screen.findByText('2 records')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?tab=attendance');

    await user.click(screen.getByRole('tab', { name: 'Overview' }));
    expect(await screen.findByRole('region', { name: 'Group' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('');
  });

  it('pages through the records as the API pages them', async () => {
    const user = userEvent.setup();
    storeSession();
    const pages = (request: FakeRequest) => {
      const { page: requested } = request.params as { page: string };
      return requested === '1'
        ? page(OMAR_ATTENDANCE.slice(0, 1), 21, 1)
        : page(OMAR_ATTENDANCE.slice(1), 21, 2);
    };
    const api = mockApi(attendanceApi({ 'GET /attendance/students/student-1': pages }));
    const router = renderApp();

    expect(await screen.findByText('21 records')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /next/i }));
    expect(await screen.findByText('Nov 23, 2026')).toBeInTheDocument();
    expect(router.state.location.search).toContain('page=2');
    expect(
      api
        .callsTo('GET /attendance/students/student-1')
        .map((call) => (call.params as { page: string }).page),
    ).toEqual(['1', '2']);
  });

  it('says in words when nothing is recorded yet', async () => {
    storeSession();
    mockApi(attendanceApi({ 'GET /attendance/students/student-1': page([]) }));
    renderApp();

    expect(await screen.findByText('No attendance recorded yet')).toBeInTheDocument();
    expect(screen.getByText('0 records')).toBeInTheDocument();
  });

  it('shows a failure with a retry, never an empty list', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(
      attendanceApi({
        'GET /attendance/students/student-1': [
          apiError(500, 'INTERNAL_ERROR'),
          page(OMAR_ATTENDANCE),
        ],
      }),
    );
    renderApp();

    expect(await screen.findByText('The attendance could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByText('No attendance recorded yet')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('2 records')).toBeInTheDocument();
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(attendanceApi());
    renderApp();

    const list = await screen.findByRole('list', { name: 'الحضور' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await within(list).findByText('مجموعة سابقة', { exact: false })).toBeInTheDocument();
  });
});
