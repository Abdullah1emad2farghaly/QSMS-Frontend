import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { AuthTokens } from '@/features/auth/types/auth.types';
import type { SchoolDashboard } from '@/features/schools/types/school.types';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { entity, roleResult, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeResponse } from '../setup/fake-api';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 1: the area (routing, guards, shell) and the dashboard
 * of the ACTIVE school (`GET /schools/{id}/dashboard`, Swagger `getSchoolDashboard`).
 */

const SCHOOL_1 = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
const SCHOOL_2 = entity('SCHOOL', 'school-2', 'org-1', 'Al Huda School');

function schoolManagerTokens(
  entities = [SCHOOL_1],
  overrides: Partial<AuthTokens> = {},
): AuthTokens {
  return tokens({
    roles: ['SCHOOL_MANAGER'],
    activeRole: 'SCHOOL_MANAGER',
    entityKind: 'SCHOOL',
    availableEntities: entities,
    activeEntity: SCHOOL_1,
    schoolId: SCHOOL_1.id,
    autoSelected: entities.length === 1,
    ...overrides,
  });
}

/** A `SchoolDashboard` as Swagger documents it (values from its example, with uneven percentages). */
function dashboardOf(schoolId: string, overrides: Partial<SchoolDashboard> = {}): SchoolDashboard {
  return {
    schoolId,
    school: {
      id: schoolId,
      code: schoolId === 'school-1' ? 'SC-000001' : 'SC-000002',
      name: schoolId === 'school-1' ? 'Al Noor Quran School' : 'Al Huda Quran School',
      status: 'ACTIVE',
    },
    date: '2026-12-01',
    timeZone: 'Africa/Cairo',
    generatedAt: '2026-12-01T08:00:00.000Z',
    statistics: {
      activeStudents: 200,
      activeTeachers: 9,
      activeGroups: 12,
      groupsWithOpenSession: 3,
    },
    teacherAttendance: {
      present: 6,
      absent: 1,
      pending: 2,
      total: 9,
      presentPercentage: 66.67,
      absentPercentage: 11.11,
    },
    studentAttendance: {
      present: 120,
      absent: 15,
      pending: 45,
      total: 180,
      presentPercentage: 66.67,
      absentPercentage: 8.33,
    },
    ...overrides,
  };
}

const EMPTY_ATTENDANCE = {
  present: 0,
  absent: 0,
  pending: 0,
  total: 0,
  presentPercentage: 0,
  absentPercentage: 0,
};

const COMMON: Record<string, FakeResponse> = {
  // Entity labels name the school's organization in the switcher and breadcrumbs.
  'GET /organizations/lookup': ok([{ id: 'org-1', name: 'Al Furqan Foundation' }], {
    page: 1,
    pageSize: 100,
    total: 1,
    totalPages: 1,
  }),
};

function renderApp(path = '/school') {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

/** The figure shown under a label of "The school at a glance". */
function figure(label: string) {
  return screen.getByText(label, { selector: 'dt' }).parentElement as HTMLElement;
}

/** Text of each legend row of an attendance panel (label, count, the API's percentage). */
function rowsOf(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll('dt')).map((term) => term.parentElement?.textContent);
}

const cairoDate = new Intl.DateTimeFormat('en', { dateStyle: 'full', timeZone: 'UTC' }).format(
  new Date(Date.UTC(2026, 11, 1)),
);

describe('school manager dashboard', () => {
  it('is the School Manager home, filled from the API of the active school only', async () => {
    storeSession();
    const api = mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /schools/school-1/dashboard': ok(dashboardOf('school-1')),
    });
    const router = renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Noor Quran School' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/school');

    // The shell lists only built pages of the ACTIVE role: no Organization Manager pages, no future modules.
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      'Dashboard',
      'Students',
      'Parents',
      'Teachers',
      'Groups',
      'Exams',
      'Subscriptions & payments',
      'Reports',
      'Import from Excel',
      'Activity log',
    ]);
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(nav).getByText('School')).toBeInTheDocument();

    // School, business date (the API's date, never this device's) and when the figures were computed.
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('SC-000001')).toBeInTheDocument();
    expect(screen.getByText(`Today, ${cairoDate}`)).toBeInTheDocument();
    // 08:00 UTC read in the API's timezone (Africa/Cairo, UTC+2).
    expect(screen.getByText(/^Figures as of 10:00\sAM GMT\+2$/)).toHaveAttribute(
      'datetime',
      '2026-12-01T08:00:00.000Z',
    );
    expect(screen.getByText('Africa/Cairo')).toBeInTheDocument();

    // General counts, exactly as returned.
    expect(within(figure('Groups in session now')).getByText('3')).toBeInTheDocument();
    expect(within(figure('Active students')).getByText('200')).toBeInTheDocument();
    expect(within(figure('Active teachers')).getByText('9')).toBeInTheDocument();
    expect(within(figure('Active groups')).getByText('12')).toBeInTheDocument();

    // Attendance: the API's counts, percentages and totals; pending has no percentage of its own.
    const teachers = screen.getByRole('region', { name: 'Teacher attendance today' });
    expect(within(teachers).getByRole('img')).toHaveAccessibleName(
      'Present 66.67%, absent 11.11%, not recorded yet 2',
    );
    const teacherRows = rowsOf(teachers);
    expect(teacherRows).toEqual([
      'Present666.67%',
      'Absent111.11%',
      'Not recorded yet2',
      'Sessions counted so far9',
    ]);
    expect(
      within(teachers).getByText(
        /^Not recorded yet: 2\. A missing record is never counted as an absence\.$/,
      ),
    ).toBeInTheDocument();

    const students = screen.getByRole('region', { name: 'Student attendance today' });
    expect(within(students).getByRole('img')).toHaveAccessibleName(
      'Present 66.67%, absent 8.33%, not recorded yet 45',
    );
    const studentRows = rowsOf(students);
    expect(studentRows).toEqual([
      'Present12066.67%',
      'Absent158.33%',
      'Not recorded yet45',
      'Students expected so far180',
    ]);

    // One request, for the session's active school, with the session's token; nothing else about schools.
    const dashboardCalls = api.callsTo('GET /schools/school-1/dashboard');
    expect(dashboardCalls).toHaveLength(1);
    expect(dashboardCalls[0]?.authorization).toMatch(/^Bearer access-/);
    expect(
      api.calls.filter((call) => call.path.startsWith('/schools')).map((call) => call.path),
    ).toEqual(['/schools/school-1/dashboard']);
    expect(api.calls.some((call) => call.path.includes('school-2'))).toBe(false);
  });

  it('says an empty day in words, never as 0%, and shows real zeros as zeros', async () => {
    storeSession();
    mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /schools/school-1/dashboard': ok(
        dashboardOf('school-1', {
          statistics: {
            activeStudents: 0,
            activeTeachers: 0,
            activeGroups: 0,
            groupsWithOpenSession: 0,
          },
          teacherAttendance: EMPTY_ATTENDANCE,
          studentAttendance: EMPTY_ATTENDANCE,
        }),
      ),
    });
    renderApp();

    expect(await screen.findAllByText('Nothing to count yet today')).toHaveLength(2);
    expect(within(figure('Active students')).getByText('0')).toBeInTheDocument();
    expect(
      within(figure('Groups in session now')).getByText('No group has a session in progress'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('shows a failure instead of figures (never zeros) and retries', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /schools/school-1/dashboard': [
        apiError(500, 'INTERNAL_ERROR'),
        ok(dashboardOf('school-1')),
      ],
    });
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'The dashboard could not be loaded' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Active students')).not.toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    // The page title comes from the confirmed session while the API has not answered.
    expect(screen.getByRole('heading', { level: 1, name: 'Al Noor School' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Noor Quran School' }),
    ).toBeInTheDocument();
    expect(within(figure('Active students')).getByText('200')).toBeInTheDocument();
    expect(api.callsTo('GET /schools/school-1/dashboard')).toHaveLength(2);
  });

  it('refreshes on demand and flags figures it could not refresh instead of passing them off as current', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /schools/school-1/dashboard': [
        ok(dashboardOf('school-1')),
        apiError(503, 'SERVICE_UNAVAILABLE', { message: 'The service is unavailable.' }),
      ],
    });
    renderApp();
    await screen.findByRole('heading', { level: 1, name: 'Al Noor Quran School' });
    const refresh = screen.getByRole('button', { name: 'Refresh' });
    await waitFor(() => expect(refresh).toBeEnabled());

    await user.click(refresh);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      /These figures could not be refreshed\. They are from 10:00\sAM GMT\+2\./,
    );
    // The last figures stay, labelled with when they were computed.
    expect(within(figure('Active students')).getByText('200')).toBeInTheDocument();
    expect(api.callsTo('GET /schools/school-1/dashboard')).toHaveLength(2);
  });

  it.each([
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 SCHOOL_NOT_FOUND', apiError(404, 'SCHOOL_NOT_FOUND')],
    ['an answer for another school', ok(dashboardOf('school-2'))],
  ])('shows nothing of the school and offers another one on %s', async (_case, answer) => {
    storeSession();
    mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /schools/school-1/dashboard': answer,
    });
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'This school is no longer available to you' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose a school' })).toHaveAttribute(
      'href',
      '/select-context?step=entity',
    );
    expect(screen.queryByText('Al Huda Quran School')).not.toBeInTheDocument();
    expect(screen.queryByText('Active students')).not.toBeInTheDocument();
  });

  it('renews an expired access token once and retries the dashboard (global auth handling)', async () => {
    storeSession();
    const api = mockApi({
      ...COMMON,
      'POST /auth/refresh': () => ok(schoolManagerTokens()),
      'GET /schools/school-1/dashboard': [
        apiError(401, 'ACCESS_TOKEN_EXPIRED'),
        ok(dashboardOf('school-1')),
      ],
    });
    renderApp();

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Noor Quran School' }),
    ).toBeInTheDocument();
    const [first, second] = api.callsTo('GET /schools/school-1/dashboard');
    expect(second?.authorization).toMatch(/^Bearer access-/);
    expect(second?.authorization).not.toBe(first?.authorization);
  });

  it.each([
    [
      '401 SESSION_REVOKED',
      apiError(401, 'SESSION_REVOKED'),
      'Your session ended. Sign in again to continue.',
    ],
    [
      '403 ACCOUNT_INACTIVE',
      apiError(403, 'ACCOUNT_INACTIVE'),
      'This account is deactivated. Contact your administrator.',
    ],
  ])('ends the session on %s and asks to sign in again', async (_case, answer, reason) => {
    storeSession();
    mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /schools/school-1/dashboard': answer,
    });
    const router = renderApp();

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.queryByText('Active students')).not.toBeInTheDocument();
  });

  it('switching school reloads the dashboard and never shows the previous school', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /schools/school-1/dashboard': ok(dashboardOf('school-1')),
      'GET /schools/school-2/dashboard': ok(
        dashboardOf('school-2', {
          statistics: {
            activeStudents: 87,
            activeTeachers: 4,
            activeGroups: 5,
            groupsWithOpenSession: 1,
          },
        }),
      ),
      'POST /auth/switch-entity': ok(
        roleResult({
          roles: ['SCHOOL_MANAGER'],
          activeRole: 'SCHOOL_MANAGER',
          entityKind: 'SCHOOL',
          availableEntities: [SCHOOL_1, SCHOOL_2],
          activeEntity: SCHOOL_2,
          schoolId: SCHOOL_2.id,
        }),
      ),
    });
    const router = renderApp();
    const visited: string[] = [];
    router.subscribe((state) => visited.push(state.location.pathname));
    await screen.findByRole('heading', { level: 1, name: 'Al Noor Quran School' });

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: /Al Huda School/ }));

    // The switch sends the user home ('/'), which picks the school area again; wait until that has settled.
    await waitFor(() => {
      expect(visited).toContain('/');
      expect(router.state.location.pathname).toBe('/school');
      expect(router.state.navigation.state).toBe('idle');
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Huda Quran School' }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(within(figure('Active students')).getByText('87')).toBeInTheDocument(),
    );
    for (const previous of ['Al Noor Quran School', 'SC-000001', '200']) {
      expect(screen.queryByText(previous)).not.toBeInTheDocument();
    }
    expect(api.callsTo('POST /auth/switch-entity')[0]?.body).toEqual({ entityId: 'school-2' });
    expect(api.callsTo('GET /schools/school-2/dashboard')).toHaveLength(1);
  });

  it('reads in Arabic, right to left, with the locale digits and percentages', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(schoolManagerTokens()),
      'GET /schools/school-1/dashboard': ok(dashboardOf('school-1')),
    });
    renderApp();

    const teachers = await screen.findByRole('region', { name: 'حضور المعلمين اليوم' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(document.documentElement).toHaveAttribute('lang', 'ar');
    const percent = new Intl.NumberFormat('ar', {
      style: 'percent',
      maximumFractionDigits: 2,
    }).format(0.6667);
    expect(within(teachers).getAllByText(percent).length).toBeGreaterThan(0);
    expect(
      within(figure('الطلاب المفعّلون')).getByText(new Intl.NumberFormat('ar').format(200)),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'لوحة المتابعة' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('region', { name: 'حضور الطلاب اليوم' })).toBeInTheDocument();
  });

  it('renders in the dark theme', async () => {
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi({
        ...COMMON,
        'POST /auth/refresh': ok(schoolManagerTokens()),
        'GET /schools/school-1/dashboard': ok(dashboardOf('school-1')),
      });
      renderApp();

      expect(
        await screen.findByRole('region', { name: 'Teacher attendance today' }),
      ).toBeInTheDocument();
      expect(document.documentElement).toHaveClass('dark');
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });
});

describe('school manager access control', () => {
  it('blocks another active role from the school area and offers the switch when the role is held', async () => {
    const org = entity('ORGANIZATION', 'org-1', null, 'Al Furqan Foundation');
    const session = {
      roles: ['ORGANIZATION_MANAGER', 'SCHOOL_MANAGER'],
      activeRole: 'ORGANIZATION_MANAGER',
      entityKind: 'ORGANIZATION' as const,
      availableEntities: [org],
      activeEntity: org,
    };
    storeSession(session);
    const api = mockApi({ ...COMMON, 'POST /auth/refresh': ok(tokens(session)) });
    renderApp('/school');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Switch to School manager' })).toHaveAttribute(
      'href',
      '/select-context?step=role&redirect=%2Fschool',
    );
    expect(api.calls.some((call) => call.path.endsWith('/dashboard'))).toBe(false);
  });

  it('keeps a School Manager out of the Organization Manager area', async () => {
    storeSession();
    const api = mockApi({ ...COMMON, 'POST /auth/refresh': ok(schoolManagerTokens()) });
    renderApp('/org/schools');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Your account does not have the Organization manager role, so this page is not available to you.',
      ),
    ).toBeInTheDocument();
    expect(
      api.calls.some(
        (call) => call.path === '/schools' || call.path.startsWith('/organizations/org-'),
      ),
    ).toBe(false);
  });

  it('sends a signed-out visitor to sign in', async () => {
    mockApi({});
    const router = renderApp('/school');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fschool');
  });

  it('asks a School Manager with several schools to choose one before the area opens', async () => {
    const session = {
      roles: ['SCHOOL_MANAGER'],
      activeRole: 'SCHOOL_MANAGER',
      entityKind: 'SCHOOL' as const,
      availableEntities: [SCHOOL_1, SCHOOL_2],
      activeEntity: null,
      selectionRequired: true,
    };
    storeSession(session);
    const api = mockApi({ ...COMMON, 'POST /auth/refresh': ok(tokens(session)) });
    const router = renderApp('/school');

    expect(await screen.findByRole('heading', { name: 'Choose a school' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/select-context');
    expect(api.calls.some((call) => call.path.endsWith('/dashboard'))).toBe(false);
  });
});
