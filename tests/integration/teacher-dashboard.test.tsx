import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import {
  GROUP_FAJR,
  GROUP_NOOR,
  mySession,
  mySlot,
  pageOf,
  SESSION_FAJR_NOW,
  SESSION_YESTERDAY,
  teacherDashboardApi,
  TEACHER_NOW,
  TEACHER_SCHOOL_1,
  TEACHER_SCHOOL_2,
  teacherProfile,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher, phase 1: the area (routing, role guard, shell) and the dashboard of
 * the session's ACTIVE school, from the Teacher's own endpoints only.
 * The clock is fixed at Wednesday 2 December 2026, 17:50 in Cairo.
 */

beforeEach(() => {
  // Only Date is faked: React, Query and the router keep real timers.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function renderApp(path = '/teacher') {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

/** The figure shown under a label of "At a glance". */
function figure(label: string) {
  return screen.getByText(label, { selector: 'dt' }).parentElement as HTMLElement;
}

describe('teacher dashboard', () => {
  it('is the Teacher home, filled from the Teacher endpoints and kept to the active school', async () => {
    storeSession();
    const api = mockApi({
      ...teacherDashboardApi(),
      'POST /auth/refresh': ok(teacherTokens([TEACHER_SCHOOL_1, TEACHER_SCHOOL_2])),
    });
    const router = renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hassan' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/teacher');

    // The shell lists only the Teacher's built pages: no School Manager pages, no later phases.
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Dashboard', 'Groups', 'Weekly schedule', 'Exams', 'Mushaf']);
    expect(within(nav).getByText('Teaching')).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Greeting for 17:50 in Cairo, today's business date, the active school, and "teaching now".
    expect(screen.getByText('Good evening')).toBeInTheDocument();
    expect(screen.getByText('Wednesday, December 2, 2026')).toHaveAttribute(
      'datetime',
      '2026-12-02',
    );
    expect(screen.getAllByText('Al Noor School').length).toBeGreaterThan(0);
    expect(await screen.findByText('Teaching now')).toBeInTheDocument();

    // Counts from complete answers of school-1 only (school-2's group of 40 is left out).
    await waitFor(() => expect(within(figure('Active groups')).getByText('2')).toBeInTheDocument());
    expect(within(figure('Your students')).getByText('30')).toBeInTheDocument();
    expect(within(figure('Sessions per week')).getByText('3')).toBeInTheDocument();

    // Today: the open session first, then the later slot that has no session yet.
    const today = screen.getByRole('region', { name: 'Today' });
    expect(await within(today).findByText('In session now')).toBeInTheDocument();
    expect(within(today).getByText(/^Until 7:00\sPM$/)).toBeInTheDocument();
    const rows = within(today).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/^6:00\sPM – 7:00\sPMAl Fajr CircleOpen$/),
      expect.stringMatching(/^8:00\sPM – 9:00\sPMAl Noor CircleLater today$/),
    ]);

    // The week, Saturday first, today marked; school-2's slot is not there.
    const week = screen.getByRole('region', { name: 'This week' });
    const days = within(week)
      .getAllByRole('listitem')
      .filter((item) => item.parentElement?.tagName === 'OL');
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveTextContent(/^Saturday4:00\sPM · Al Fajr Circle$/);
    expect(days[1]).toHaveTextContent('SundayNo sessions');
    expect(days[4]).toHaveAttribute('aria-current', 'date');
    expect(days[4]).toHaveTextContent(
      /^WednesdayToday6:00\sPM · Al Fajr Circle8:00\sPM · Al Noor Circle$/,
    );

    // The groups, as the API describes them.
    const groups = screen.getByRole('region', { name: 'Your groups' });
    const [fajr, noor] = within(groups).getAllByRole('listitem');
    expect(fajr).toHaveTextContent('Al Fajr Circle');
    expect(fajr).toHaveTextContent('In session now');
    expect(fajr).toHaveTextContent('18 students');
    expect(fajr).toHaveTextContent('Whole group');
    expect(await within(groups).findAllByText('78. النبأ')).toHaveLength(2);
    expect(fajr).toHaveTextContent(/Saturday 4:00\sPM · Wednesday 6:00\sPM/);
    expect(noor).toHaveTextContent('12 students');
    expect(noor).toHaveTextContent('Individual');

    // Nothing of the Teacher's other school is shown; it is only counted, with a way to switch.
    for (const other of ['Other School Circle', '40 students', /9:00\sAM/]) {
      expect(screen.queryByText(other)).not.toBeInTheDocument();
    }
    expect(screen.getByText('You also teach at 1 other school')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Switch school' })).toHaveAttribute(
      'href',
      '/select-context?step=entity',
    );

    // Requests: the Teacher's own endpoints, with the session's token; nothing of other roles.
    expect(api.callsTo('GET /teachers/me')).toHaveLength(1);
    expect(api.callsTo('GET /teachers/me')[0]?.authorization).toMatch(/^Bearer access-/);
    expect(api.callsTo('GET /groups/mine')[0]?.params).toEqual({
      page: '1',
      pageSize: '100',
      sort: 'name',
    });
    expect(api.callsTo('GET /group-schedules/mine')).toHaveLength(1);
    // Yesterday's session is on the first page, so one page covers today.
    expect(api.callsTo('GET /sessions/mine').map((call) => call.params)).toEqual([
      { page: '1', pageSize: '20', sort: '-scheduledStart' },
    ]);
    const forbidden =
      /^\/(schools|reports|teachers\/schools|groups\/schools|groups\/teacher|subscriptions|exams)/;
    expect(api.calls.filter((call) => forbidden.test(call.path))).toEqual([]);
  });

  it('reads further pages of sessions until it reaches an earlier day', async () => {
    storeSession();
    const pages = (request: FakeRequest) => {
      const { page } = request.params as { page: string };
      return page === '1'
        ? pageOf([SESSION_FAJR_NOW], { page: 1, total: 21 })
        : pageOf([SESSION_YESTERDAY], { page: 2, total: 21 });
    };
    const api = mockApi({
      ...teacherDashboardApi({ 'GET /sessions/mine': pages }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    const today = await screen.findByRole('region', { name: 'Today' });
    await within(today).findByText('In session now');
    expect(
      api.callsTo('GET /sessions/mine').map((call) => (call.params as { page: string }).page),
    ).toEqual(['1', '2']);
  });

  it('says a free day and empty lists in words, and shows real zeros as zeros', async () => {
    storeSession();
    mockApi({
      ...teacherDashboardApi({
        'GET /teachers/me': ok(teacherProfile()),
        'GET /groups/mine': pageOf([], { pageSize: 100 }),
        'GET /group-schedules/mine': ok([]),
        'GET /sessions/mine': pageOf([]),
      }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    expect(await screen.findByText('No sessions on your schedule today')).toBeInTheDocument();
    expect(screen.getByText('You have no weekly slots at this school yet.')).toBeInTheDocument();
    expect(await screen.findByText('You have no groups at this school yet')).toBeInTheDocument();
    expect(within(figure('Active groups')).getByText('0')).toBeInTheDocument();
    expect(within(figure('Your students')).getByText('0')).toBeInTheDocument();
    expect(within(figure('Sessions per week')).getByText('0')).toBeInTheDocument();
    expect(screen.queryByText(/other school/)).not.toBeInTheDocument();
    expect(screen.queryByText('Teaching now')).not.toBeInTheDocument();
  });

  it('says when the day is over and names the next teaching day', async () => {
    vi.setSystemTime(new Date('2026-12-02T19:30:00.000Z')); // 21:30 in Cairo
    storeSession();
    mockApi({
      ...teacherDashboardApi({
        'GET /sessions/mine': pageOf([
          mySession({
            id: 'noor-done',
            groupId: 'group-noor',
            slotId: 'slot-noor-wed',
            status: 'COMPLETED',
            scheduledStart: '2026-12-02T18:00:00.000Z',
            scheduledEnd: '2026-12-02T19:00:00.000Z',
          }),
          mySession({
            id: 'fajr-cancelled',
            groupId: 'group-fajr',
            slotId: 'slot-fajr-wed',
            status: 'CANCELLED',
            cancelSource: 'TEACHER',
            cancelReason: 'Mosque maintenance',
          }),
          SESSION_YESTERDAY,
        ]),
      }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    const today = await screen.findByRole('region', { name: 'Today' });
    expect(await within(today).findByText('No more sessions today')).toBeInTheDocument();
    expect(within(today).getByText('Your next teaching day is Saturday.')).toBeInTheDocument();
    expect(within(today).getByText('Cancelled')).toBeInTheDocument();
    expect(within(today).getByText('Reason: Mosque maintenance')).toBeInTheDocument();
    expect(within(today).getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('Good evening')).toBeInTheDocument();
  });

  it('shows the next session first when none is in progress, with a slot not opened yet', async () => {
    vi.setSystemTime(new Date('2026-12-02T08:00:00.000Z')); // 10:00 in Cairo
    storeSession();
    mockApi({
      ...teacherDashboardApi({ 'GET /sessions/mine': pageOf([SESSION_YESTERDAY]) }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    const today = await screen.findByRole('region', { name: 'Today' });
    expect(await within(today).findByText('Next up')).toBeInTheDocument();
    expect(within(today).getByText(/^Starts at 6:00\sPM$/)).toBeInTheDocument();
    expect(
      within(today).getByText('The system opens it 15 minutes before it starts.'),
    ).toBeInTheDocument();
    expect(within(today).queryByText('In session now')).not.toBeInTheDocument();
    expect(screen.getByText('Good morning')).toBeInTheDocument();
  });

  it('shows a failed section as a failure (never zeros), keeps the others, and retries', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...teacherDashboardApi({
        'GET /groups/mine': [
          apiError(500, 'INTERNAL_ERROR'),
          pageOf([GROUP_FAJR, GROUP_NOOR], { pageSize: 100 }),
        ],
      }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    const groups = await screen.findByRole('region', { name: 'Your groups' });
    expect(await within(groups).findByText('Your groups could not be loaded')).toBeInTheDocument();
    expect(within(figure('Active groups')).getByText('Not available')).toBeInTheDocument();
    expect(within(figure('Your students')).getByText('Not available')).toBeInTheDocument();
    await waitFor(() =>
      expect(within(figure('Sessions per week')).getByText('3')).toBeInTheDocument(),
    );
    // Today and the week do not depend on the groups list.
    expect(
      await within(screen.getByRole('region', { name: 'Today' })).findByText('In session now'),
    ).toBeInTheDocument();

    await user.click(within(groups).getByRole('button', { name: 'Try again' }));

    expect(await within(groups).findByText('18 students')).toBeInTheDocument();
    expect(within(figure('Your students')).getByText('30')).toBeInTheDocument();
    expect(api.callsTo('GET /groups/mine')).toHaveLength(2);
  });

  it('reports a failed day of sessions in the Today section only', async () => {
    storeSession();
    mockApi({
      ...teacherDashboardApi({ 'GET /sessions/mine': apiError(500, 'INTERNAL_ERROR') }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    const today = await screen.findByRole('region', { name: 'Today' });
    expect(
      await within(today).findByText("Today's sessions could not be loaded"),
    ).toBeInTheDocument();
    expect(within(today).queryByText('Al Fajr Circle')).not.toBeInTheDocument();
    const week = screen.getByRole('region', { name: 'This week' });
    expect(await within(week).findAllByText(/Al Fajr Circle/)).not.toHaveLength(0);
    expect(screen.queryByText('Teaching now')).not.toBeInTheDocument();
  });

  it('keeps the dashboard when only the profile fails, named from the session', async () => {
    storeSession();
    mockApi({
      ...teacherDashboardApi({ 'GET /teachers/me': apiError(500, 'INTERNAL_ERROR') }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    expect(
      await screen.findByText(
        'Your profile could not be loaded. Your schedule and groups are still shown.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Ahmed Ali Hassan' })).toBeInTheDocument();
    expect(
      await within(screen.getByRole('region', { name: 'Your groups' })).findByText(
        'Al Fajr Circle',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['404 TEACHER_NOT_FOUND', apiError(404, 'TEACHER_NOT_FOUND')],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
  ])('shows no dashboard when the profile is refused (%s)', async (_case, answer) => {
    storeSession();
    mockApi({
      ...teacherDashboardApi({ 'GET /teachers/me': answer }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'Your teacher profile is not available' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your account' })).toHaveAttribute(
      'href',
      '/account',
    );
    expect(screen.queryByText('Al Fajr Circle')).not.toBeInTheDocument();
  });

  it('shows nothing of a school the Teacher is no longer linked to and offers another one', async () => {
    storeSession();
    mockApi({
      ...teacherDashboardApi({
        'GET /teachers/me': ok(teacherProfile({ schoolIds: ['school-2'] })),
      }),
      'POST /auth/refresh': ok(teacherTokens([TEACHER_SCHOOL_1, TEACHER_SCHOOL_2])),
    });
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'This school is no longer available to you' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose a school' })).toHaveAttribute(
      'href',
      '/select-context?step=entity',
    );
    expect(screen.queryByText('Al Fajr Circle')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Today' })).not.toBeInTheDocument();
  });

  it('ends the session when the API revokes it, like everywhere else', async () => {
    storeSession();
    mockApi({
      ...teacherDashboardApi({ 'GET /teachers/me': apiError(401, 'SESSION_REVOKED') }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    const router = renderApp();

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(
      await screen.findByText('Your session ended. Sign in again to continue.'),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('reads in Arabic, right to left, with Arabic weekday names and digits', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({
      ...teacherDashboardApi(),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    const today = await screen.findByRole('region', { name: 'اليوم' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(document.documentElement).toHaveAttribute('lang', 'ar');
    expect(await within(today).findByText('في جلسة الآن')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'هذا الأسبوع' })).toHaveTextContent('السبت');
    await waitFor(() =>
      expect(
        within(figure('المجموعات النشطة')).getByText(new Intl.NumberFormat('ar').format(2)),
      ).toBeInTheDocument(),
    );
    expect(screen.getByRole('link', { name: 'لوحة المتابعة' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByText('التدريس')).toBeInTheDocument();
    expect(screen.getByText('مساء الخير')).toBeInTheDocument();
  });

  it('renders in the dark theme', async () => {
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi({ ...teacherDashboardApi(), 'POST /auth/refresh': ok(teacherTokens()) });
      renderApp();

      expect(await screen.findByRole('region', { name: 'Today' })).toBeInTheDocument();
      expect(document.documentElement).toHaveClass('dark');
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });

  it('keeps a weekly slot of another day out of today', async () => {
    storeSession();
    mockApi({
      ...teacherDashboardApi({
        'GET /group-schedules/mine': ok([
          mySlot({
            id: 'mon',
            groupId: 'group-noor',
            groupName: 'Al Noor Circle',
            dayOfWeek: 'MONDAY',
          }),
        ]),
        'GET /sessions/mine': pageOf([SESSION_YESTERDAY]),
      }),
      'POST /auth/refresh': ok(teacherTokens()),
    });
    renderApp();

    const today = await screen.findByRole('region', { name: 'Today' });
    expect(
      await within(today).findByText('No sessions on your schedule today'),
    ).toBeInTheDocument();
    expect(within(today).getByText('Your next teaching day is Monday.')).toBeInTheDocument();
  });
});

describe('teacher access control', () => {
  it('keeps a Teacher out of the School Manager area', async () => {
    storeSession();
    const api = mockApi({ ...teacherDashboardApi(), 'POST /auth/refresh': ok(teacherTokens()) });
    renderApp('/school');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Your account does not have the School manager role, so this page is not available to you.',
      ),
    ).toBeInTheDocument();
    expect(api.calls.some((call) => call.path.startsWith('/schools'))).toBe(false);
  });

  it('keeps a Teacher out of the Organization Manager area', async () => {
    storeSession();
    const api = mockApi({ ...teacherDashboardApi(), 'POST /auth/refresh': ok(teacherTokens()) });
    renderApp('/org');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(api.calls.some((call) => call.path.startsWith('/organizations/org-'))).toBe(false);
  });

  it('keeps a School Manager out of the Teacher area and offers the switch when the role is held', async () => {
    const school = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
    const session = {
      roles: ['SCHOOL_MANAGER', 'TEACHER'],
      activeRole: 'SCHOOL_MANAGER',
      entityKind: 'SCHOOL' as const,
      availableEntities: [school],
      activeEntity: school,
      schoolId: school.id,
    };
    storeSession(session);
    const api = mockApi({ ...teacherDashboardApi(), 'POST /auth/refresh': ok(tokens(session)) });
    renderApp('/teacher');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Switch to Teacher' })).toHaveAttribute(
      'href',
      '/select-context?step=role&redirect=%2Fteacher',
    );
    expect(
      api.calls.some((call) => call.path.endsWith('/mine') || call.path === '/teachers/me'),
    ).toBe(false);
  });

  it('sends a Teacher with several schools and none chosen to choose one first', async () => {
    storeSession();
    const api = mockApi({
      ...teacherDashboardApi(),
      'POST /auth/refresh': ok(
        teacherTokens([TEACHER_SCHOOL_1, TEACHER_SCHOOL_2], {
          activeEntity: null,
          schoolId: null,
          selectionRequired: true,
        }),
      ),
    });
    const router = renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Choose a school' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/select-context');
    expect(api.calls.some((call) => call.path === '/teachers/me')).toBe(false);
  });

  it('sends a signed-out visitor to sign in', async () => {
    mockApi({});
    const router = renderApp('/teacher');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fteacher');
  });
});
