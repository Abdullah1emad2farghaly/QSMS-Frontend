/*
 * QSMS service worker: Web Push only. It caches nothing and handles no
 * requests, so the app behaves exactly as without it.
 *
 * The server's push message is not documented in the API contract. It is
 * read defensively: a JSON object with `title` and/or `body` (the fields of
 * the API's `Notification`) is shown as given; anything else shows a generic
 * notification in the browser's language. Either way, the open pages are told
 * to read the notifications again, and a click opens the notifications page.
 */

const NOTIFICATIONS_PATH = '/notifications';
const MESSAGE_TYPE = 'qsms:notification';

function fallbackTitle() {
  const language = (self.navigator && self.navigator.language) || '';
  return language.toLowerCase().startsWith('ar') ? 'إشعار جديد' : 'New notification';
}

function readPayload(data) {
  if (!data) return {};
  try {
    const json = data.json();
    return json && typeof json === 'object' ? json : {};
  } catch {
    try {
      const text = data.text();
      return text ? { body: text } : {};
    } catch {
      return {};
    }
  }
}

async function tellOpenPages() {
  const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const page of pages) page.postMessage({ type: MESSAGE_TYPE });
}

self.addEventListener('install', () => {
  // Take over at once: there is nothing cached to migrate.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  const payload = readPayload(event.data);
  const title =
    typeof payload.title === 'string' && payload.title.trim() ? payload.title : fallbackTitle();
  const options = {
    body: typeof payload.body === 'string' ? payload.body : '',
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    dir: 'auto',
    // One notification per id, when the message carries one: a repeat replaces it.
    tag: typeof payload.id === 'string' ? payload.id : undefined,
    data: { url: NOTIFICATIONS_PATH },
  };
  event.waitUntil(
    Promise.all([self.registration.showNotification(title, options), tellOpenPages()]),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(NOTIFICATIONS_PATH, self.location.origin).href;
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const page = pages.find((client) => new URL(client.url).origin === self.location.origin);
      if (page) {
        await page.focus();
        if ('navigate' in page) await page.navigate(target);
        return;
      }
      await self.clients.openWindow(target);
    })(),
  );
});
