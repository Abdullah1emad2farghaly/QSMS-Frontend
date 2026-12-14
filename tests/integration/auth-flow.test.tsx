import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';

import { entity, roleResult, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, noContent, ok } from '../setup/fake-api';
import { teacherDashboardApi } from '../setup/teacher-fixtures';
import { renderWithProviders } from '../setup/test-utils';

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

async function signIn(user: ReturnType<typeof userEvent.setup>, password = 'secret1') {
  await user.type(await screen.findByLabelText('Phone number'), '01001234567');
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

const lookup = ok([{ id: 'org-1', name: 'Al Huda Foundation' }], {
  page: 1,
  pageSize: 100,
  total: 1,
  totalPages: 1,
});

const devices = ok({
  maxActiveSessions: 3,
  items: [
    {
      id: 'sess-1',
      deviceLabel: 'Chrome on Windows',
      createdAt: '2026-11-01T09:00:00.000Z',
      lastActiveAt: '2026-11-30T08:00:00.000Z',
      expiresAt: '2026-12-30T08:00:00.000Z',
      isCurrent: true,
    },
    {
      id: 'sess-2',
      deviceLabel: 'Chrome on Android',
      createdAt: '2026-11-10T09:00:00.000Z',
      lastActiveAt: '2026-11-29T08:00:00.000Z',
      expiresAt: '2026-12-29T08:00:00.000Z',
      isCurrent: false,
    },
  ],
});

describe('sign in', () => {
  it('signs in with one role and lands on the account page', async () => {
    const user = userEvent.setup();
    const api = mockApi({ 'POST /auth/login': ok(tokens()) });
    const router = renderApp('/login');

    await signIn(user);

    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/account');
    const [login] = api.callsTo('POST /auth/login');
    expect(login?.body).toEqual({ phone: '01001234567', password: 'secret1' });
    expect(login?.authorization).toBeNull();
  });

  it('explains wrong credentials and clears the password', async () => {
    const user = userEvent.setup();
    mockApi({ 'POST /auth/login': apiError(401, 'INVALID_CREDENTIALS') });
    renderApp('/login');

    await signIn(user);

    expect(
      await screen.findByText('The phone number or password is incorrect.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('explains the 3-device limit with a way out', async () => {
    const user = userEvent.setup();
    mockApi({
      'POST /auth/login': apiError(422, 'SESSION_LIMIT_REACHED', {
        details: { maxActiveSessions: 3 },
      }),
    });
    renderApp('/login');

    await signIn(user);

    expect(
      await screen.findByText('This account is signed in on too many devices'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reset password' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('validates the form before calling the API', async () => {
    const user = userEvent.setup();
    const api = mockApi({});
    renderApp('/login');

    await user.click(await screen.findByRole('button', { name: 'Sign in' }));

    expect(await screen.findAllByText('This field is required.')).toHaveLength(2);
    expect(api.calls).toHaveLength(0);
  });
});

describe('role and entity selection', () => {
  it('chooses a role, then one of its several entities', async () => {
    const user = userEvent.setup();
    const schools = [
      entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School'),
      entity('SCHOOL', 'school-2', 'org-1', 'Al Huda School'),
    ];
    const login = tokens({ roles: ['TEACHER', 'PARENT'], activeRole: null });
    const api = mockApi({
      // The Teacher area's dashboard (Teacher phase 1) is where a ready Teacher lands.
      ...teacherDashboardApi(),
      'POST /auth/login': ok(login),
      'POST /auth/switch-role': ok(
        roleResult({
          activeRole: 'TEACHER',
          entityKind: 'SCHOOL',
          availableEntities: schools,
          selectionRequired: true,
        }),
      ),
      'POST /auth/switch-entity': ok(
        roleResult({
          activeRole: 'TEACHER',
          entityKind: 'SCHOOL',
          availableEntities: schools,
          activeEntity: schools[1] ?? null,
          schoolId: 'school-2',
        }),
      ),
      'GET /organizations/lookup': lookup,
    });
    renderApp('/login');
    await signIn(user);

    await user.click(await screen.findByRole('button', { name: /^Teacher/ }));
    expect(await screen.findByRole('heading', { name: 'Choose a school' })).toBeInTheDocument();

    // Entity names come from the API (`AvailableEntity.name`); the organization names the subtitle.
    const choice = await screen.findByRole('button', {
      name: /Al Huda School.*In Al Huda Foundation/,
    });
    await user.click(choice);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hassan' }),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /auth/switch-role')[0]).toMatchObject({
      body: { role: 'TEACHER' },
      authorization: `Bearer ${login.accessToken}`,
    });
    expect(api.callsTo('POST /auth/switch-entity')[0]?.body).toEqual({ entityId: 'school-2' });
  });

  it('never invents an entity: an entity-bound role without any shows an empty state', async () => {
    const user = userEvent.setup();
    mockApi({
      'POST /auth/login': ok(
        tokens({
          roles: ['SCHOOL_MANAGER'],
          activeRole: 'SCHOOL_MANAGER',
          entityKind: 'SCHOOL',
          availableEntities: [],
        }),
      ),
    });
    renderApp('/login');
    await signIn(user);

    expect(await screen.findByText('Nothing to work in with this role')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Your account' })).not.toBeInTheDocument();
  });
});

describe('session lifecycle', () => {
  it('restores the session after a reload', async () => {
    const stored = storeSession();
    const api = mockApi({ 'POST /auth/refresh': ok(tokens()) });
    renderApp('/');

    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeInTheDocument();
    expect(api.callsTo('POST /auth/refresh')[0]?.body).toEqual({
      refreshToken: stored.refreshToken,
    });
  });

  it('returns to sign-in with an explanation when the refresh token is rejected', async () => {
    storeSession();
    mockApi({ 'POST /auth/refresh': apiError(401, 'REFRESH_TOKEN_EXPIRED') });
    renderApp('/account');

    expect(
      await screen.findByText('Your session ended. Sign in again to continue.'),
    ).toBeInTheDocument();
  });

  it('refreshes an expired access token once and retries the request', async () => {
    storeSession();
    const afterBoot = tokens();
    const afterExpiry = tokens();
    const api = mockApi({
      'POST /auth/refresh': [ok(afterBoot), ok(afterExpiry)],
      'GET /auth/sessions': [apiError(401, 'ACCESS_TOKEN_EXPIRED'), devices],
    });
    renderApp('/account/sessions');

    expect(await screen.findByText('Chrome on Android')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 devices in use')).toBeInTheDocument();
    const listCalls = api.callsTo('GET /auth/sessions');
    expect(listCalls.map((call) => call.authorization)).toEqual([
      `Bearer ${afterBoot.accessToken}`,
      `Bearer ${afterExpiry.accessToken}`,
    ]);
  });

  it('signs out another device after confirmation', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      'POST /auth/refresh': ok(tokens()),
      'GET /auth/sessions': devices,
      'DELETE /auth/sessions/sess-2': noContent(),
    });
    renderApp('/account/sessions');

    const android = (await screen.findByText('Chrome on Android')).closest('li');
    await user.click(
      within(android as HTMLElement).getByRole('button', { name: 'Sign out device' }),
    );
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Sign out device',
      }),
    );

    await waitFor(() => expect(api.callsTo('DELETE /auth/sessions/sess-2')).toHaveLength(1));
  });

  it('signs out and clears the stored session', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ 'POST /auth/refresh': ok(tokens()), 'POST /auth/logout': noContent() });
    renderApp('/account');

    await user.click(await screen.findByRole('button', { name: 'Sign out' }));

    expect(await screen.findByText('You’ve signed out.')).toBeInTheDocument();
    expect(api.callsTo('POST /auth/logout')).toHaveLength(1);
    expect(window.localStorage.getItem('qsms.auth.session')).toBeNull();
  });

  it('forces an initial password change before anything else', async () => {
    const user = userEvent.setup();
    mockApi({
      'POST /auth/login': ok(tokens({ mustChangePassword: true })),
      'POST /auth/change-password': noContent(),
    });
    renderApp('/login');
    await signIn(user, '4567');

    expect(
      await screen.findByRole('heading', { name: 'Set your own password' }),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Current password'), '4567');
    await user.type(screen.getByLabelText('New password'), 'newpass1');
    await user.type(screen.getByLabelText('Confirm new password'), 'newpass1');
    await user.click(screen.getByRole('button', { name: 'Change password' }));

    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeInTheDocument();
  });
});

describe('language and direction', () => {
  it('switches the sign-in screen to Arabic, right-to-left', async () => {
    const user = userEvent.setup();
    mockApi({});
    renderApp('/login');

    await user.click(await screen.findByRole('button', { name: 'Switch to العربية' }));

    expect(await screen.findByRole('heading', { name: 'تسجيل الدخول' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(screen.getByLabelText('رقم الهاتف')).toHaveAttribute('dir', 'ltr');
  });
});
