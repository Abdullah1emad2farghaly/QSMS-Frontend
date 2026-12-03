import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import {
  GROUP_FAJR,
  GROUP_OTHER_SCHOOL,
  mySession,
  mySlot,
  SESSION_FAJR_NOW,
  studentTeacherView,
  teacherGroupApi,
  TEACHER_NOW,
  teacherTokens,
} from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Teacher, phase 2: the Teacher's groups, a group's students, weekly schedule
 * and sessions, a student's page, a session's page (with cancellation) and the
 * weekly schedule, from endpoints authorized for TEACHER only.
 * The clock is fixed at Wednesday 2 December 2026, 17:50 in Cairo.
 */

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(TEACHER_NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

function signedInTeacher(overrides: Parameters<typeof teacherGroupApi>[0] = {}) {
  storeSession();
  return mockApi({ ...teacherGroupApi(overrides), 'POST /auth/refresh': ok(teacherTokens()) });
}

describe('teacher navigation', () => {
  it('lists the Teacher pages built so far and opens the groups from the sidebar', async () => {
    const user = userEvent.setup();
    signedInTeacher();
    const router = renderApp('/teacher');

    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Dashboard', 'Groups', 'Weekly schedule', 'Exams', 'Mushaf']);

    await user.click(within(nav).getByRole('link', { name: 'Groups' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Your groups' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/teacher/groups');
    expect(within(nav).getByRole('link', { name: 'Groups' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('links the dashboard to the session in progress, the groups and the schedule', async () => {
    signedInTeacher();
    renderApp('/teacher');

    const today = await screen.findByRole('region', { name: 'Today' });
    expect(await within(today).findByRole('link', { name: 'Open session' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr/sessions/session-fajr',
    );
    const week = screen.getByRole('region', { name: 'This week' });
    expect(within(week).getByRole('link', { name: 'Full schedule' })).toHaveAttribute(
      'href',
      '/teacher/schedule',
    );
    const groups = screen.getByRole('region', { name: 'Your groups' });
    expect(within(groups).getByRole('link', { name: 'View all groups' })).toHaveAttribute(
      'href',
      '/teacher/groups',
    );
    expect(await within(groups).findByRole('link', { name: 'Al Fajr Circle' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr',
    );
  });
});

describe('teacher groups', () => {
  it('lists the active groups of the active school only, each opening its page', async () => {
    signedInTeacher();
    renderApp('/teacher/groups');

    expect(await screen.findByText('2 active groups')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Al Fajr Circle' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr',
    );
    expect(screen.getByRole('link', { name: 'Al Noor Circle' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-noor',
    );
    expect(screen.queryByText(GROUP_OTHER_SCHOOL.name)).not.toBeInTheDocument();
  });

  it('shows a group with its students, server-paged and sorted', async () => {
    const user = userEvent.setup();
    const api = signedInTeacher();
    renderApp('/teacher/groups/group-fajr');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Fajr Circle' }),
    ).toBeInTheDocument();
    expect(screen.getByText('In session now')).toBeInTheDocument();
    expect(screen.getByText('Whole group')).toBeInTheDocument();
    expect(screen.getByText('Forward')).toBeInTheDocument();

    const table = await screen.findByRole('table', { name: 'Students of Al Fajr Circle' });
    expect(within(table).getByRole('link', { name: 'Omar Ahmed Mohamed' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr/students/student-omar',
    );
    expect(within(table).getByText('Inactive')).toBeInTheDocument();
    expect(screen.getByText('2 students in this group')).toBeInTheDocument();
    expect(api.callsTo('GET /groups/group-fajr/students')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: 'assignedAt',
    });

    await user.click(screen.getByRole('combobox', { name: 'Order' }));
    await user.click(await screen.findByRole('option', { name: 'Joined last' }));
    await waitFor(() =>
      expect(api.callsTo('GET /groups/group-fajr/students').at(-1)?.params).toEqual({
        page: '1',
        pageSize: '20',
        sort: '-assignedAt',
      }),
    );
    // The School Manager's group endpoints are never called.
    expect(api.calls.some((call) => call.path.startsWith('/groups/schools'))).toBe(false);
  });

  it('shows the group weekly schedule, Saturday first, today marked', async () => {
    signedInTeacher();
    renderApp('/teacher/groups/group-fajr?tab=schedule');

    const week = await screen.findByRole('list', { name: 'Weekly schedule' });
    const days = within(week).getAllByRole('listitem');
    expect(days).toHaveLength(7);
    expect(days[0]).toHaveTextContent(/^Saturday4:00\sPM – 5:00\sPM$/);
    expect(days[1]).toHaveTextContent('SundayNo slot');
    expect(days[4]).toHaveAttribute('aria-current', 'date');
    expect(days[4]).toHaveTextContent(/^WednesdayToday6:00\sPM – 7:00\sPM$/);
  });

  it('lists the group sessions, filters them by status on the server, and opens one', async () => {
    const user = userEvent.setup();
    const api = signedInTeacher();
    renderApp('/teacher/groups/group-fajr?tab=sessions');

    const table = await screen.findByRole('table', { name: 'Sessions of Al Fajr Circle' });
    expect(within(table).getByRole('link', { name: 'Dec 2, 2026' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr/sessions/session-fajr',
    );
    expect(
      within(table).getByText('You cancelled this session: Mosque maintenance'),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /sessions/groups/group-fajr')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-scheduledStart',
    });

    await user.click(screen.getByRole('combobox', { name: 'Status' }));
    await user.click(await screen.findByRole('option', { name: 'Cancelled' }));
    await waitFor(() =>
      expect(api.callsTo('GET /sessions/groups/group-fajr').at(-1)?.params).toEqual({
        page: '1',
        pageSize: '20',
        sort: '-scheduledStart',
        'filter[status]': 'CANCELLED',
      }),
    );
  });

  it.each([
    ['403 ACCESS_DENIED (not the Teacher’s group, or archived)', apiError(403, 'ACCESS_DENIED')],
    ['404 GROUP_NOT_FOUND', apiError(404, 'GROUP_NOT_FOUND')],
    ['a group of another school', ok(GROUP_OTHER_SCHOOL)],
  ])('shows nothing of a group on %s', async (_case, answer) => {
    signedInTeacher({ 'GET /groups/group-fajr': answer });
    renderApp('/teacher/groups/group-fajr');

    expect(
      await screen.findByRole('heading', { name: 'This group is not available to you' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to your groups' })).toHaveAttribute(
      'href',
      '/teacher/groups',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows a load failure of a group with a retry', async () => {
    const user = userEvent.setup();
    const api = signedInTeacher({
      'GET /groups/group-fajr': [apiError(500, 'INTERNAL_ERROR'), ok(GROUP_FAJR)],
    });
    renderApp('/teacher/groups/group-fajr');

    expect(await screen.findByText('The group could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Fajr Circle' }),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /groups/group-fajr')).toHaveLength(2);
  });
});

describe('teacher student page', () => {
  it('shows the Teacher view of a student: name, status, join date and group only', async () => {
    signedInTeacher();
    renderApp('/teacher/groups/group-fajr/students/student-omar');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Joined Oct 18, 2026')).toHaveAttribute('datetime', '2026-10-18');
    expect(await screen.findByRole('link', { name: 'Al Fajr Circle' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr',
    );
    expect(
      screen.getByText("Teachers see a student's name, status and join date only."),
    ).toBeInTheDocument();
  });

  it.each([
    ['403 ACCESS_DENIED (not in a group of the Teacher)', apiError(403, 'ACCESS_DENIED')],
    [
      'a student of another school',
      ok(
        studentTeacherView({
          id: 'student-omar',
          fullName: 'Omar Ahmed Mohamed',
          schoolId: 'school-2',
        }),
      ),
    ],
  ])('shows nothing of the student on %s', async (_case, answer) => {
    signedInTeacher({ 'GET /students/student-omar': answer });
    renderApp('/teacher/groups/group-fajr/students/student-omar');

    expect(
      await screen.findByRole('heading', { name: 'This student is not available to you' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Omar Ahmed Mohamed')).not.toBeInTheDocument();
  });
});

describe('teacher session page', () => {
  it('shows the session, its timeline, and lets its Teacher cancel it with a reason', async () => {
    const user = userEvent.setup();
    const cancelled = mySession({
      ...SESSION_FAJR_NOW,
      status: 'CANCELLED',
      cancelledAt: '2026-12-02T15:55:00.000Z',
      cancelledBy: '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10',
      cancelSource: 'TEACHER',
      cancelReason: 'Teacher is ill',
    });
    const api = signedInTeacher({
      'POST /sessions/session-fajr/cancel': ok(cancelled),
    });
    renderApp('/teacher/groups/group-fajr/sessions/session-fajr');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Wednesday, December 2, 2026' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Al Fajr Circle · 6:00\sPM – 7:00\sPM$/)).toBeInTheDocument();
    expect(screen.getByText('Open')).toBeInTheDocument();
    const timeline = screen.getByRole('region', { name: 'Timeline' });
    expect(within(timeline).getByText(/^5:45\sPM$/)).toBeInTheDocument();
    expect(within(timeline).getAllByText('Not yet')).toHaveLength(2);

    await user.click(await screen.findByRole('button', { name: 'Cancel session' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cancel this session?' });
    expect(dialog).toHaveTextContent('A cancellation cannot be undone.');

    // The reason is required: nothing is sent without one.
    await user.click(within(dialog).getByRole('button', { name: 'Cancel session' }));
    expect(
      await within(dialog).findByText('Write why the session is cancelled.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /sessions/session-fajr/cancel')).toHaveLength(0);

    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), '  Teacher is ill  ');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel session' }));

    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Cancel this session?' }),
      ).not.toBeInTheDocument(),
    );
    expect(api.callsTo('POST /sessions/session-fajr/cancel')[0]?.body).toEqual({
      reason: 'Teacher is ill',
    });
    expect(await screen.findByText('The session is cancelled.')).toBeInTheDocument();
    expect(
      screen.getAllByText('You cancelled this session: Teacher is ill').length,
    ).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Cancel session' })).not.toBeInTheDocument();
  });

  it('reloads the session when the API says it can no longer be cancelled', async () => {
    const user = userEvent.setup();
    const completed = mySession({
      ...SESSION_FAJR_NOW,
      status: 'COMPLETED',
      completedAt: '2026-12-02T17:00:00.000Z',
    });
    const api = signedInTeacher({
      'GET /sessions/session-fajr': [ok(SESSION_FAJR_NOW), ok(completed)],
      'POST /sessions/session-fajr/cancel': apiError(409, 'CLASS_SESSION_NOT_CANCELLABLE'),
    });
    renderApp('/teacher/groups/group-fajr/sessions/session-fajr');

    await user.click(await screen.findByRole('button', { name: 'Cancel session' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cancel this session?' });
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Late');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel session' }));

    expect(
      await within(dialog).findByText(
        'This session can no longer be cancelled: it is already completed or cancelled.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(api.callsTo('GET /sessions/session-fajr')).toHaveLength(2));
  });

  it.each([
    ['a completed session', mySession({ ...SESSION_FAJR_NOW, status: 'COMPLETED' })],
    ['a session of another Teacher', mySession({ ...SESSION_FAJR_NOW, teacherId: 'teacher-2' })],
  ])('does not offer to cancel %s', async (_case, session) => {
    signedInTeacher({ 'GET /sessions/session-fajr': ok(session) });
    renderApp('/teacher/groups/group-fajr/sessions/session-fajr');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Wednesday, December 2, 2026' }),
    ).toBeInTheDocument();
    // Wait for the profile, which decides whether the action is offered.
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Timeline' })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: 'Cancel session' })).not.toBeInTheDocument();
  });

  it.each([
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
    ['404 CLASS_SESSION_NOT_FOUND', apiError(404, 'CLASS_SESSION_NOT_FOUND')],
    [
      'a session of another group than the address names',
      ok(mySession({ ...SESSION_FAJR_NOW, groupId: 'group-noor' })),
    ],
  ])('shows nothing of the session on %s', async (_case, answer) => {
    signedInTeacher({ 'GET /sessions/session-fajr': answer });
    renderApp('/teacher/groups/group-fajr/sessions/session-fajr');

    expect(
      await screen.findByRole('heading', { name: 'This session is not available to you' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the group' })).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr?tab=sessions',
    );
  });
});

describe('teacher weekly schedule', () => {
  it('lays out the week of the active school with exact totals, each slot opening its group', async () => {
    signedInTeacher();
    renderApp('/teacher/schedule');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Your weekly schedule' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Your slots at Al Noor School, Saturday first, in your school's local time.",
      ),
    ).toBeInTheDocument();

    // 3 slots of school-1 (school-2's is left out), 2 groups, 3 hours.
    const figure = (label: string) =>
      screen.getByText(label, { selector: 'dt' }).parentElement as HTMLElement;
    expect(await within(figure('Sessions per week')).findByText('3')).toBeInTheDocument();
    expect(within(figure('Groups on the schedule')).getByText('2')).toBeInTheDocument();
    expect(within(figure('Teaching time per week')).getByText('3 h')).toBeInTheDocument();

    const saturday = screen
      .getByRole('heading', { level: 2, name: 'Saturday' })
      .closest('li') as HTMLElement;
    expect(within(saturday).getByRole('link')).toHaveAttribute(
      'href',
      '/teacher/groups/group-fajr?tab=schedule',
    );
    const wednesday = screen
      .getByRole('heading', { level: 2, name: /^Wednesday/ })
      .closest('li') as HTMLElement;
    expect(wednesday).toHaveAttribute('aria-current', 'date');
    expect(within(wednesday).getAllByRole('link')).toHaveLength(2);
    expect(within(wednesday).getByText('In session now')).toBeInTheDocument();
    expect(screen.queryByText('Other School Circle')).not.toBeInTheDocument();
  });

  it('says so when the Teacher has no slots at this school', async () => {
    signedInTeacher({
      'GET /group-schedules/mine': ok([
        mySlot({ id: 'elsewhere', groupId: 'g', groupName: 'Elsewhere', schoolId: 'school-2' }),
      ]),
    });
    renderApp('/teacher/schedule');

    expect(
      await screen.findByText('You have no weekly slots at this school yet'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Elsewhere')).not.toBeInTheDocument();
  });
});

describe('teacher phase 2 language and access', () => {
  it('reads the group page in Arabic, right to left', async () => {
    await changeLanguage('ar');
    signedInTeacher();
    renderApp('/teacher/groups/group-fajr?tab=schedule');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Fajr Circle' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    const week = await screen.findByRole('list', { name: 'الجدول الأسبوعي' });
    expect(within(week).getAllByRole('listitem')[0]).toHaveTextContent('السبت');
    expect(screen.getByRole('tab', { name: /الطلاب/ })).toBeInTheDocument();
  });

  it('keeps a School Manager out of the Teacher group pages', async () => {
    const school = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
    const session = {
      roles: ['SCHOOL_MANAGER'],
      activeRole: 'SCHOOL_MANAGER',
      entityKind: 'SCHOOL' as const,
      availableEntities: [school],
      activeEntity: school,
      schoolId: school.id,
    };
    storeSession(session);
    const api = mockApi({ ...teacherGroupApi(), 'POST /auth/refresh': ok(tokens(session)) });
    renderApp('/teacher/groups/group-fajr/sessions/session-fajr');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    const teacherCalls = (call: FakeRequest) =>
      call.path.startsWith('/groups/') || call.path.startsWith('/sessions/');
    expect(api.calls.filter(teacherCalls)).toEqual([]);
  });
});
