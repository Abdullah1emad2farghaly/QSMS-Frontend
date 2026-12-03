import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeRequest } from '../setup/fake-api';
import {
  CHILD_IN_GROUP,
  CHILD_NO_GROUP,
  childrenPage,
  myParentProfile,
  parentDashboardApi,
  parentTokens,
} from '../setup/parent-fixtures';
import { teacherDashboardApi, teacherTokens } from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Parent, phase 1: the area (routing, role guard, shell) and the dashboard,
 * from the Parent's own endpoints only (`/parents/me`, `/students/mine`).
 * The Parent acts in no entity.
 */

function renderApp(path = '/parent') {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe('parent dashboard', () => {
  it('is the Parent home, filled from the Parent endpoints', async () => {
    storeSession();
    const api = mockApi({ ...parentDashboardApi(), 'POST /auth/refresh': ok(parentTokens()) });
    const router = renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ahmed Mohamed Ali' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/parent');

    // The shell lists only the Parent's built pages.
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Dashboard', 'Exams', 'Reports']);
    expect(within(nav).getByText('Family')).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // The header: the role, the phone and how many children the complete list holds.
    expect(screen.getAllByText('Parent').length).toBeGreaterThan(0);
    expect(await screen.findByText('3 children')).toBeInTheDocument();

    // The children: active first (by name), then archived; each as the API describes it.
    const children = screen.getByRole('region', { name: 'Your children' });
    const cards = within(children).getAllByRole('listitem');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent('Omar Ahmed Mohamed');
    expect(cards[0]).toHaveTextContent('Active');
    expect(cards[0]).toHaveTextContent('Al Fajr Circle');
    expect(cards[0]).toHaveTextContent('Joined Oct 18, 2026');
    expect(cards[1]).toHaveTextContent('Yusuf Ahmed Mohamed');
    expect(cards[1]).toHaveTextContent('Not in a group now');
    expect(cards[1]).toHaveTextContent('Joined Nov 2, 2026');
    expect(cards[2]).toHaveTextContent('Ali Ahmed Mohamed');
    expect(cards[2]).toHaveTextContent('Archived');
    // A National ID is not shown on the dashboard.
    expect(screen.queryByText('30001010123456')).not.toBeInTheDocument();

    // The Parent's own record, read only.
    const details = screen.getByRole('region', { name: 'Your details' });
    expect(within(details).getByText('+201001234567')).toBeInTheDocument();
    expect(await within(details).findByText('Qalyubia › Qalyub')).toBeInTheDocument();
    expect(within(details).getByText('Barmasha')).toBeInTheDocument();
    expect(within(details).getByText('1 school')).toBeInTheDocument();
    expect(
      within(details).getByText("Only your child's school can change these details."),
    ).toBeInTheDocument();
    expect(within(details).queryByRole('button')).not.toBeInTheDocument();

    // Requests: the Parent's own endpoints only, with the session's token.
    expect(api.callsTo('GET /parents/me')).toHaveLength(1);
    expect(api.callsTo('GET /parents/me')[0]?.authorization).toMatch(/^Bearer access-/);
    expect(api.callsTo('GET /students/mine').map((call) => call.params)).toEqual([
      { page: '1', pageSize: '100', sort: 'fullName' },
    ]);
    const forbidden =
      /^\/(schools|reports|parents\/(?!me)|students\/(?!mine)|groups|subscriptions)/;
    expect(api.calls.filter((call) => forbidden.test(call.path))).toEqual([]);
  });

  it('reads every page of the children', async () => {
    storeSession();
    const pages = (request: FakeRequest) => {
      const { page } = request.params as { page: string };
      return page === '1'
        ? childrenPage([CHILD_IN_GROUP], { page: 1, pageSize: 100, total: 101 })
        : childrenPage([CHILD_NO_GROUP], { page: 2, pageSize: 100, total: 101 });
    };
    const api = mockApi({
      ...parentDashboardApi({ 'GET /students/mine': pages }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    const children = await screen.findByRole('region', { name: 'Your children' });
    expect(await within(children).findByText('Yusuf Ahmed Mohamed')).toBeInTheDocument();
    expect(within(children).getByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(
      api.callsTo('GET /students/mine').map((call) => (call.params as { page: string }).page),
    ).toEqual(['1', '2']);
  });

  it('says in words when no child is registered under the Parent', async () => {
    storeSession();
    mockApi({
      ...parentDashboardApi({
        'GET /students/mine': childrenPage([]),
        'GET /parents/me': ok(myParentProfile({ schoolIds: ['school-1', 'school-2'] })),
      }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    expect(
      await screen.findByText('No children are registered under your name yet'),
    ).toBeInTheDocument();
    expect(screen.getByText('0 children')).toBeInTheDocument();
    expect(await screen.findByText('2 schools')).toBeInTheDocument();
  });

  it('shows failed children as a failure (never an empty list), keeps the details, and retries', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...parentDashboardApi({
        'GET /students/mine': [apiError(500, 'INTERNAL_ERROR'), childrenPage([CHILD_IN_GROUP])],
      }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    const children = await screen.findByRole('region', { name: 'Your children' });
    expect(
      await within(children).findByText('Your children could not be loaded'),
    ).toBeInTheDocument();
    expect(
      within(children).getByText('The service is having a problem. Try again in a moment.'),
    ).toBeInTheDocument();
    expect(
      within(children).queryByText('No children are registered under your name yet'),
    ).not.toBeInTheDocument();
    // The count is not known, so it is not shown as 0.
    expect(screen.queryByText(/\d children?$/)).not.toBeInTheDocument();
    expect(
      await within(screen.getByRole('region', { name: 'Your details' })).findByText('Barmasha'),
    ).toBeInTheDocument();

    await user.click(within(children).getByRole('button', { name: 'Try again' }));
    expect(await within(children).findByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(screen.getByText('1 child')).toBeInTheDocument();
    expect(api.callsTo('GET /students/mine')).toHaveLength(2);
  });

  it('keeps the children when only the profile fails, named from the session', async () => {
    storeSession();
    mockApi({
      ...parentDashboardApi({ 'GET /parents/me': apiError(500, 'INTERNAL_ERROR') }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    // The session's name (`AuthUser.fullName`) until the profile loads.
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ahmed Ali Hassan' }),
    ).toBeInTheDocument();
    const details = screen.getByRole('region', { name: 'Your details' });
    expect(
      await within(details).findByText('Your details could not be loaded'),
    ).toBeInTheDocument();
    expect(within(details).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(await screen.findByText('Omar Ahmed Mohamed')).toBeInTheDocument();
  });

  it.each([
    ['404 PARENT_NOT_FOUND', apiError(404, 'PARENT_NOT_FOUND')],
    ['403 ACCESS_DENIED', apiError(403, 'ACCESS_DENIED')],
  ])('shows nothing of the area when the account has no Parent profile (%s)', async (_, error) => {
    storeSession();
    mockApi({
      ...parentDashboardApi({ 'GET /parents/me': error }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    renderApp();

    expect(
      await screen.findByRole('heading', { name: 'Your parent profile is not available' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to your account' })).toHaveAttribute(
      'href',
      '/account',
    );
    expect(screen.queryByRole('region', { name: 'Your children' })).not.toBeInTheDocument();
  });

  it('ends the session when the API revokes it, like everywhere else', async () => {
    storeSession();
    mockApi({
      ...parentDashboardApi({ 'GET /parents/me': apiError(401, 'SESSION_REVOKED') }),
      'POST /auth/refresh': ok(parentTokens()),
    });
    const router = renderApp();

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('reads in Arabic, right to left, with Arabic digits', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({ ...parentDashboardApi(), 'POST /auth/refresh': ok(parentTokens()) });
    renderApp();

    const children = await screen.findByRole('region', { name: 'أبناؤك' });
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(document.documentElement).toHaveAttribute('lang', 'ar');
    expect(await within(children).findByText('ليس في مجموعة حاليًا')).toBeInTheDocument();
    expect(
      await screen.findByText(`${new Intl.NumberFormat('ar').format(3)} أبناء`),
    ).toBeInTheDocument();
    expect(screen.getByText('الأسرة')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'لوحة المتابعة' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});

describe('parent access control', () => {
  it('keeps a Parent out of the Teacher area', async () => {
    storeSession();
    const api = mockApi({ ...parentDashboardApi(), 'POST /auth/refresh': ok(parentTokens()) });
    renderApp('/teacher');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(
      api.calls.some((call) => call.path.endsWith('/mine') && call.path !== '/students/mine'),
    ).toBe(false);
  });

  it('keeps a Teacher out of the Parent area and offers the switch when the role is held', async () => {
    const school = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
    storeSession();
    const api = mockApi({
      ...teacherDashboardApi(),
      'POST /auth/refresh': ok(teacherTokens([school], { roles: ['TEACHER', 'PARENT'] })),
    });
    renderApp('/parent');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Switch to Parent' })).toHaveAttribute(
      'href',
      '/select-context?step=role&redirect=%2Fparent',
    );
    await waitFor(() =>
      expect(
        api.calls.some((call) => call.path === '/parents/me' || call.path === '/students/mine'),
      ).toBe(false),
    );
  });

  it('keeps a School Manager without the Parent role out, with no switch offered', async () => {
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
    mockApi({ 'POST /auth/refresh': ok(tokens(session)) });
    renderApp('/parent');

    expect(
      await screen.findByText(
        'Your account does not have the Parent role, so this page is not available to you.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Switch to Parent' })).not.toBeInTheDocument();
  });

  it('sends a signed-out visitor to sign in', async () => {
    mockApi({});
    const router = renderApp('/parent');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fparent');
  });
});
