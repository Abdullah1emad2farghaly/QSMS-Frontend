import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { releasePushOnSignOut } from '@/features/notifications';

import { storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, noContent, ok, type FakeResponse } from '../setup/fake-api';
import { latestSocket, sockets, type FakeSocket } from '../setup/fake-socket';
import { notification, notificationsApi } from '../setup/notification-fixtures';
import { parentDashboardApi, parentTokens } from '../setup/parent-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Live notifications (backend Module 31, Socket.IO): one connection per
 * signed-in account at the API's origin, the access token in `auth.token`;
 * `notification:new` brings a saved notification, `connection:ready` asks to
 * read the list and count again. The REST API stays the source of truth.
 */

const COUNT = 'GET /notifications/unread-count';

function renderApp(path = '/parent') {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

function parentApi(overrides: Record<string, unknown> = {}) {
  return {
    ...parentDashboardApi(),
    ...notificationsApi(),
    'POST /auth/refresh': ok(parentTokens()),
    ...(overrides as Record<string, FakeResponse>),
  };
}

async function openedSocket(): Promise<FakeSocket> {
  await waitFor(() => expect(latestSocket()).toBeDefined());
  return latestSocket() as FakeSocket;
}

describe('the live channel', () => {
  it('connects once, at the API origin, with the access token in the handshake', async () => {
    storeSession();
    mockApi(parentApi());
    renderApp();

    const socket = await openedSocket();
    // VITE_API_BASE_URL is http://localhost/api in tests: the socket uses its origin.
    expect(socket.url).toBe('http://localhost');
    expect(socket.options.path).toBe('/socket.io');
    expect(socket.options.transports).toEqual(['websocket', 'polling']);
    expect(await socket.handshakeToken()).toMatch(/^access-/);
    expect(sockets).toHaveLength(1);
  });

  it('stays the same connection while moving between pages', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(parentApi());
    renderApp();

    await openedSocket();
    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    await user.click(within(nav).getByRole('link', { name: 'Exams' }));
    await screen.findByRole('heading', { level: 1, name: 'Exam schedule' });
    await user.click(await screen.findByRole('button', { name: /Notifications/ }));
    await user.click(await screen.findByRole('link', { name: 'See all notifications' }));
    await screen.findByRole('heading', { level: 1, name: 'Notifications' });
    expect(sockets).toHaveLength(1);
    expect(latestSocket()?.disconnected).toBe(false);
  });

  it('opens nothing without a ready session', async () => {
    storeSession({ mustChangePassword: true });
    mockApi({ 'POST /auth/refresh': ok(parentTokens({ mustChangePassword: true })) });
    renderApp('/change-password');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Set your own password' }),
    ).toBeInTheDocument();
    expect(sockets).toHaveLength(0);
  });

  it('reads the list and the count again on connection:ready', async () => {
    storeSession();
    const api = mockApi(parentApi());
    renderApp();

    const socket = await openedSocket();
    await waitFor(() => expect(api.callsTo(COUNT)).toHaveLength(1));
    act(() => socket.serverAccept());
    await waitFor(() => expect(api.callsTo(COUNT)).toHaveLength(2));
  });

  it('adds a new notification at once, once, raises the count and says so', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(parentApi());
    renderApp();

    const socket = await openedSocket();
    act(() => socket.serverAccept());
    await waitFor(() => expect(api.callsTo(COUNT)).toHaveLength(2));
    const bell = await screen.findByRole('button', { name: 'Notifications, 2 unread' });
    await user.click(bell);
    const latest = await screen.findByRole('list', { name: 'Latest notifications' });
    expect(within(latest).getAllByRole('listitem')).toHaveLength(3);

    const arrived = notification({
      id: 'n-new',
      type: 'GROUP_STUDENT_MOVED',
      title: 'Omar moved to Al Noor Circle',
      body: 'Omar moved from Al Fajr Circle to Al Noor Circle.',
      createdAt: '2026-12-03T07:31:00.000Z',
    });
    act(() => socket.serverEmit('notification:new', arrived));

    expect(
      await screen.findByRole('button', { name: 'Notifications, 3 unread' }),
    ).toBeInTheDocument();
    const items = within(latest).getAllByRole('listitem');
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent('Omar moved to Al Noor Circle');
    // A toast with the API's title and text, besides the item in the list.
    await waitFor(() =>
      expect(screen.getAllByText('Omar moved to Al Noor Circle').length).toBeGreaterThanOrEqual(2),
    );
    expect(
      screen.getAllByText('Omar moved from Al Fajr Circle to Al Noor Circle.').length,
    ).toBeGreaterThanOrEqual(2);

    // The same notification again (e.g. after a reconnection) changes nothing.
    act(() => socket.serverEmit('notification:new', arrived));
    expect(within(latest).getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Notifications, 3 unread' })).toBeInTheDocument();
  });

  it('ignores a payload that is not a notification', async () => {
    storeSession();
    const api = mockApi(parentApi());
    renderApp();

    const socket = await openedSocket();
    act(() => socket.serverAccept());
    await waitFor(() => expect(api.callsTo(COUNT)).toHaveLength(2));
    act(() => socket.serverEmit('notification:new', { hello: 'world' }));
    expect(
      await screen.findByRole('button', { name: 'Notifications, 2 unread' }),
    ).toBeInTheDocument();
  });
});

describe('when the server refuses or closes the connection', () => {
  it('renews an expired token once and connects again', async () => {
    storeSession();
    const api = mockApi(parentApi());
    renderApp();

    const socket = await openedSocket();
    const refreshes = api.callsTo('POST /auth/refresh').length;
    const failed = Object.assign(new Error('AUTHENTICATION_FAILED'), {
      data: { code: 'AUTHENTICATION_FAILED' },
    });
    act(() => socket.serverEmit('connect_error', failed));
    await waitFor(() => expect(socket.connectCalls).toBe(1));
    expect(api.callsTo('POST /auth/refresh')).toHaveLength(refreshes + 1);

    // Refused again with the renewed token: no endless retries.
    act(() => socket.serverEmit('connect_error', failed));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(socket.connectCalls).toBe(1);
  });

  it('never retries an account that must change its password', async () => {
    storeSession();
    const api = mockApi(parentApi());
    renderApp();

    const socket = await openedSocket();
    const refreshes = api.callsTo('POST /auth/refresh').length;
    act(() =>
      socket.serverEmit(
        'connect_error',
        Object.assign(new Error('PASSWORD_CHANGE_REQUIRED'), {
          data: { code: 'PASSWORD_CHANGE_REQUIRED' },
        }),
      ),
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(socket.connectCalls).toBe(0);
    expect(api.callsTo('POST /auth/refresh')).toHaveLength(refreshes);
  });

  it('reconnects after the server closed it while the session lives on', async () => {
    storeSession();
    mockApi(parentApi());
    renderApp();

    const socket = await openedSocket();
    act(() => socket.serverAccept());
    act(() => socket.serverEmit('disconnect', 'io server disconnect'));
    await waitFor(() => expect(socket.connectCalls).toBe(1));
  });

  it('stays closed, and signs out, when the session ended elsewhere', async () => {
    storeSession();
    mockApi(
      parentApi({
        'POST /auth/refresh': [ok(parentTokens()), apiError(401, 'REFRESH_TOKEN_INVALID')],
      }),
    );
    const router = renderApp();

    const socket = await openedSocket();
    act(() => socket.serverAccept());
    act(() => socket.serverEmit('disconnect', 'io server disconnect'));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(socket.connectCalls).toBe(0);
    expect(socket.disconnected).toBe(true);
  });
});

describe('signing out', () => {
  it('closes the live channel before the logout request', async () => {
    const user = userEvent.setup();
    const unregister = releasePushOnSignOut();
    storeSession();
    let closedBeforeLogout: boolean | null = null;
    mockApi(
      parentApi({
        'POST /auth/logout': () => {
          closedBeforeLogout = latestSocket()?.disconnected ?? null;
          return noContent();
        },
      }),
    );
    renderApp();

    await openedSocket();
    await user.click(await screen.findByRole('button', { name: /Account menu/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    unregister();

    expect(closedBeforeLogout).toBe(true);
  });

  it('a role without an area also gets the live channel', async () => {
    storeSession();
    mockApi({ ...notificationsApi(), 'POST /auth/refresh': ok(tokens()) });
    renderApp('/account');

    expect(await screen.findByRole('heading', { name: 'Your account' })).toBeInTheDocument();
    expect(await openedSocket()).toBeDefined();
  });
});
