import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { releasePushOnSignOut } from '@/features/notifications';
import { changeLanguage } from '@/lib/i18n';

import { entity, storeSession, tokens, USER } from '../setup/auth-fixtures';
import { apiError, mockApi, noContent, ok } from '../setup/fake-api';
import {
  ENDPOINT,
  fakeSubscription,
  installPushBrowser,
  NOTIFICATIONS,
  notificationPage,
  notificationsApi,
  pushSubscription,
  unreadCount,
} from '../setup/notification-fixtures';
import { parentDashboardApi, parentTokens } from '../setup/parent-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Notifications (every role): the header bell, the notifications page and Web
 * Push for this browser. The account's notifications come from the API as
 * rendered there; every change is followed by reading the count and list again.
 */

let restoreBrowser: (() => void) | null = null;
afterEach(() => {
  restoreBrowser?.();
  restoreBrowser = null;
});

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

/** A Parent with the notifications answers (any role would do: the bell is the shell's). */
function parentApi(overrides: Record<string, unknown> = {}) {
  return {
    ...parentDashboardApi(),
    ...notificationsApi(overrides),
    'POST /auth/refresh': ok(parentTokens()),
  };
}

describe('the header bell', () => {
  it('shows the unread count and, when opened, the latest notifications as the API rendered them', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(parentApi());
    renderApp('/parent');

    const bell = await screen.findByRole('button', { name: 'Notifications, 2 unread' });
    expect(within(bell).getByText('2')).toBeInTheDocument();
    // The latest are read only once the panel opens.
    expect(api.callsTo('GET /notifications')).toHaveLength(0);

    await user.click(bell);
    const latest = await screen.findByRole('list', { name: 'Latest notifications' });
    const items = within(latest).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent('Unread: Exam result recorded');
    expect(items[0]).toHaveTextContent('Omar scored 24.5 out of 30');
    expect(within(items[1] as HTMLElement).getByText('نُقل عمر إلى مجموعة أخرى')).toHaveAttribute(
      'dir',
      'auto',
    );
    expect(items[2]).not.toHaveTextContent('Unread:');
    expect(api.callsTo('GET /notifications')[0]?.params).toEqual({
      page: '1',
      pageSize: '6',
      sort: '-createdAt',
    });
  });

  it('marks one notification, then all, as read, and reads the count again each time', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      parentApi({
        'GET /notifications/unread-count': [unreadCount(2), unreadCount(1), unreadCount(0)],
        'POST /notifications/n-1/read': noContent(),
        'POST /notifications/read-all': noContent(),
      }),
    );
    renderApp('/parent');

    await user.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }));
    await user.click(
      await screen.findByRole('button', { name: 'Mark “Exam result recorded” as read' }),
    );
    await waitFor(() => expect(api.callsTo('POST /notifications/n-1/read')).toHaveLength(1));
    expect(
      await screen.findByRole('button', { name: 'Notifications, 1 unread' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark all as read' }));
    await waitFor(() => expect(api.callsTo('POST /notifications/read-all')).toHaveLength(1));
    expect(
      await screen.findByRole('button', { name: 'Notifications, 0 unread' }),
    ).toBeInTheDocument();
  });

  it('leads to the full page', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(parentApi());
    const router = renderApp('/parent');

    await user.click(await screen.findByRole('button', { name: 'Notifications, 2 unread' }));
    await user.click(await screen.findByRole('link', { name: 'See all notifications' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Notifications' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/notifications');
  });

  it('shows no count and no error in the header when the count cannot be read', async () => {
    storeSession();
    mockApi(parentApi({ 'GET /notifications/unread-count': apiError(500, 'INTERNAL_ERROR') }));
    renderApp('/parent');

    expect(await screen.findByRole('button', { name: 'Notifications' })).toBeInTheDocument();
    expect(screen.queryByText('Your notifications could not be loaded')).not.toBeInTheDocument();
  });
});

describe('the notifications page', () => {
  it('lists every notification, filters the unread ones, and keeps the filter in the address', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      parentApi({
        'GET /notifications': (request: { params: unknown }) =>
          (request.params as Record<string, string>)['filter[unread]'] === 'true'
            ? notificationPage(NOTIFICATIONS.slice(0, 2))
            : notificationPage(NOTIFICATIONS),
      }),
    );
    const router = renderApp('/notifications');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Notifications' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('3 notifications')).toBeInTheDocument();
    const all = screen.getByRole('list', { name: 'All' });
    expect(within(all).getAllByRole('listitem')).toHaveLength(3);
    expect(api.callsTo('GET /notifications')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-createdAt',
    });

    await user.click(await screen.findByRole('button', { name: 'Unread (2)' }));
    expect(await screen.findByText('2 notifications')).toBeInTheDocument();
    expect(api.callsTo('GET /notifications').at(-1)?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-createdAt',
      'filter[unread]': 'true',
    });
    expect(router.state.location.search).toBe('?filter=unread');
  });

  it('opens from the account menu, for every role', async () => {
    const user = userEvent.setup();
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
    mockApi({ ...notificationsApi(), 'POST /auth/refresh': ok(tokens(session)) });
    const router = renderApp('/notifications');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Notifications' }),
    ).toBeInTheDocument();
    // The School Manager's own sidebar stays.
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getByRole('link', { name: 'Students' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Account menu/ }));
    expect(await screen.findByRole('menuitem', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/notifications',
    );
    expect(router.state.location.pathname).toBe('/notifications');
  });

  it('is open to a role without an area of its own', async () => {
    storeSession();
    // `tokens()` is a MAIN_ADMIN session: it lands on the account page, yet has notifications.
    mockApi({ ...notificationsApi(), 'POST /auth/refresh': ok(tokens()) });
    renderApp('/notifications');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Notifications' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('3 notifications')).toBeInTheDocument();
  });

  it('deletes one notification, and clears every one after a confirmation', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(
      parentApi({
        'GET /notifications': [
          notificationPage(NOTIFICATIONS),
          notificationPage(NOTIFICATIONS.slice(1)),
          notificationPage([]),
        ],
        'DELETE /notifications/n-1': noContent(),
        'DELETE /notifications': noContent(),
      }),
    );
    renderApp('/notifications');

    await user.click(await screen.findByRole('button', { name: 'Delete “Exam result recorded”' }));
    expect(await screen.findByText('Notification deleted.')).toBeInTheDocument();
    expect(api.callsTo('DELETE /notifications/n-1')).toHaveLength(1);
    expect(await screen.findByText('2 notifications')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear all' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('This permanently deletes every notification');
    expect(api.callsTo('DELETE /notifications')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Clear all' }));
    await waitFor(() => expect(api.callsTo('DELETE /notifications')).toHaveLength(1));
    expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
  });

  it('shows a list that could not be read as a failure, with a retry', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(
      parentApi({
        'GET /notifications': [apiError(500, 'INTERNAL_ERROR'), notificationPage(NOTIFICATIONS)],
      }),
    );
    renderApp('/notifications');

    expect(await screen.findByText('Your notifications could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText('No notifications yet')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('3 notifications')).toBeInTheDocument();
  });

  it('says when nothing is unread', async () => {
    storeSession();
    mockApi(
      parentApi({
        'GET /notifications/unread-count': unreadCount(0),
        'GET /notifications': notificationPage([]),
      }),
    );
    renderApp('/notifications?filter=unread');

    expect(await screen.findByText("You're all caught up")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
  });

  it('sends a signed-out visitor to sign in', async () => {
    mockApi({});
    const router = renderApp('/notifications');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Fnotifications');
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(parentApi());
    renderApp('/notifications');

    expect(await screen.findByRole('heading', { level: 1, name: 'الإشعارات' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(
      await screen.findByRole('button', { name: 'الإشعارات، اثنان غير مقروءين' }),
    ).toBeInTheDocument();
  });
});

describe('Web Push for this browser', () => {
  it('says when the browser cannot receive pushes, and lists the browsers that do', async () => {
    storeSession();
    mockApi(
      parentApi({
        'GET /notifications/push-subscriptions': ok({
          items: [
            pushSubscription({
              id: 'push-9',
              isCurrentSession: false,
              lastSuccessAt: '2026-12-02T12:00:00.000Z',
            }),
          ],
        }),
      }),
    );
    renderApp('/notifications');

    const push = await screen.findByRole('region', { name: 'Browser notifications' });
    expect(within(push).getByText('Not supported')).toBeInTheDocument();
    expect(within(push).queryByRole('button', { name: 'Turn on' })).not.toBeInTheDocument();
    const devices = await within(push).findByRole('list', {
      name: 'Browsers receiving your notifications',
    });
    expect(devices).toHaveTextContent('Another sign-in');
    expect(devices).toHaveTextContent(/last delivered/);
  });

  it('turns on: asks the browser, subscribes with the server key and registers this browser', async () => {
    const user = userEvent.setup();
    const browser = installPushBrowser();
    restoreBrowser = browser.restore;
    storeSession();
    const api = mockApi(
      parentApi({
        'GET /notifications/push-subscriptions': [
          ok({ items: [] }),
          ok({ items: [pushSubscription()] }),
        ],
        'POST /notifications/push-subscriptions': ok(pushSubscription()),
      }),
    );
    renderApp('/notifications');

    const push = await screen.findByRole('region', { name: 'Browser notifications' });
    expect(await within(push).findByText('Off')).toBeInTheDocument();
    await user.click(within(push).getByRole('button', { name: 'Turn on' }));

    expect(await within(push).findByText('On')).toBeInTheDocument();
    expect(browser.requestPermission).toHaveBeenCalledTimes(1);
    expect(browser.register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    expect(api.callsTo('POST /notifications/push-subscriptions')[0]?.body).toEqual({
      endpoint: ENDPOINT,
      keys: { p256dh: 'p256dh-key', auth: 'auth-secret' },
    });
    expect(window.localStorage.getItem('qsms.push')).toBe(USER.id);
  });

  it('turns off: removes this browser from the account and from the browser', async () => {
    const user = userEvent.setup();
    const subscription = fakeSubscription();
    const browser = installPushBrowser({ permission: 'granted', subscription });
    restoreBrowser = browser.restore;
    storeSession();
    const api = mockApi(
      parentApi({
        'GET /notifications/push-subscriptions': [
          ok({ items: [pushSubscription()] }),
          ok({ items: [] }),
        ],
        'POST /notifications/push-subscriptions/unsubscribe': noContent(),
      }),
    );
    renderApp('/notifications');

    const push = await screen.findByRole('region', { name: 'Browser notifications' });
    expect(await within(push).findByText('On')).toBeInTheDocument();
    await user.click(within(push).getByRole('button', { name: 'Turn off' }));

    expect(await within(push).findByText('Off')).toBeInTheDocument();
    expect(api.callsTo('POST /notifications/push-subscriptions/unsubscribe')[0]?.body).toEqual({
      endpoint: ENDPOINT,
    });
    expect(subscription.unsubscribed).toBe(true);
  });

  it('explains a refused permission, and registers nothing', async () => {
    const user = userEvent.setup();
    const browser = installPushBrowser({ answer: 'denied' });
    restoreBrowser = browser.restore;
    storeSession();
    const api = mockApi(parentApi());
    renderApp('/notifications');

    const push = await screen.findByRole('region', { name: 'Browser notifications' });
    await user.click(await within(push).findByRole('button', { name: 'Turn on' }));
    expect(
      await within(push).findByText(/The browser did not allow notifications/),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /notifications/push-subscriptions')).toHaveLength(0);
  });

  it('says when the server has no Web Push, while in-app notifications still work', async () => {
    const browser = installPushBrowser();
    restoreBrowser = browser.restore;
    storeSession();
    mockApi(
      parentApi({ 'GET /notifications/push/public-key': apiError(422, 'PUSH_NOT_CONFIGURED') }),
    );
    renderApp('/notifications');

    const push = await screen.findByRole('region', { name: 'Browser notifications' });
    expect(await within(push).findByText('Not available')).toBeInTheDocument();
    expect(within(push).queryByRole('button', { name: 'Turn on' })).not.toBeInTheDocument();
    expect(await screen.findByText('3 notifications')).toBeInTheDocument();
  });

  it("renews the same account's subscription after signing in again, and only that account's", async () => {
    const browser = installPushBrowser({ permission: 'granted', subscription: fakeSubscription() });
    restoreBrowser = browser.restore;
    window.localStorage.setItem('qsms.push', USER.id);
    storeSession();
    const api = mockApi(
      parentApi({ 'POST /notifications/push-subscriptions': ok(pushSubscription()) }),
    );
    renderApp('/parent');

    await waitFor(() =>
      expect(api.callsTo('POST /notifications/push-subscriptions')).toHaveLength(1),
    );
    expect(api.callsTo('POST /notifications/push-subscriptions')[0]?.body).toMatchObject({
      endpoint: ENDPOINT,
    });
  });

  it('removes this browser from the account before signing out, while the session is valid', async () => {
    const user = userEvent.setup();
    const unregister = releasePushOnSignOut();
    const browser = installPushBrowser({ permission: 'granted', subscription: fakeSubscription() });
    restoreBrowser = () => {
      browser.restore();
      unregister();
    };
    storeSession();
    const api = mockApi(
      parentApi({
        'POST /notifications/push-subscriptions/unsubscribe': noContent(),
        'POST /auth/logout': noContent(),
      }),
    );
    renderApp('/parent');

    await user.click(await screen.findByRole('button', { name: /Account menu/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    const order = api.calls
      .map((call) => `${call.method} ${call.path}`)
      .filter((key) => key.endsWith('/unsubscribe') || key === 'POST /auth/logout');
    expect(order).toEqual([
      'POST /notifications/push-subscriptions/unsubscribe',
      'POST /auth/logout',
    ]);
    const release = api.callsTo('POST /notifications/push-subscriptions/unsubscribe')[0];
    expect(release?.authorization).toMatch(/^Bearer access-/);
  });
});
