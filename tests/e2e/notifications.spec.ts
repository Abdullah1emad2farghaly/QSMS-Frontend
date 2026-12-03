import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsParent } from './parent';

/*
 * Notifications on real browsers (mobile, tablet, desktop projects): the
 * header bell and its panel, and the notifications page with Web Push.
 * Sign-in and the mocked API live in ./parent (any role has the same bell).
 */

test('the bell shows the unread count and the latest notifications, on every screen size', async ({
  page,
}) => {
  await signInAsParent(page);
  const bell = page.getByRole('button', { name: 'Notifications, 2 unread' });
  await expect(bell).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await bell.click();
  const latest = page.getByRole('list', { name: 'Latest notifications' });
  await expect(latest.getByText('Exam result recorded')).toBeVisible();
  await expect(latest.getByText('نُقل عمر إلى مجموعة أخرى')).toBeVisible();
  await page.getByRole('link', { name: 'See all notifications' }).click();
  await expect(page).toHaveURL(/\/notifications$/);
});

test('the notifications page and browser notifications, in both directions', async ({ page }) => {
  await page.context().grantPermissions(['notifications']);
  await signInAsParent(page);
  await page.goto('/notifications');
  await expect(page.getByRole('heading', { level: 1, name: 'Notifications' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'All' }).getByRole('listitem')).toHaveCount(2);
  // The page follows what this browser reports, and the browsers differ:
  // - no Push API (chromium-headless-shell): "Not supported", no button;
  // - headless Chromium may still answer "denied" after grantPermissions, as it
  //   has no system notifications: "Blocked in the browser", no button;
  // - otherwise (a real Chrome, checked by hand): "Off" with "Turn on".
  const push = page.getByRole('region', { name: 'Browser notifications' });
  const browser = await page.evaluate(() => ({
    supported:
      window.isSecureContext &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window,
    permission: 'Notification' in window ? Notification.permission : null,
  }));
  const turnOn = push.getByRole('button', { name: 'Turn on' });
  if (!browser.supported) {
    await expect(push.getByText('Not supported', { exact: true })).toBeVisible();
    await expect(turnOn).toHaveCount(0);
  } else if (browser.permission === 'denied') {
    await expect(push.getByText('Blocked in the browser', { exact: true })).toBeVisible();
    await expect(turnOn).toHaveCount(0);
  } else {
    await expect(push.getByText('Off', { exact: true })).toBeVisible();
    await expect(turnOn).toBeVisible();
  }
  await expectNoHorizontalOverflow(page);
});

test('the notifications page reads right to left in Arabic, and in the dark theme', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signInAsParent(page);
  await page.evaluate(() => window.localStorage.setItem('qsms.language', 'ar'));
  await page.goto('/notifications');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('heading', { level: 1, name: 'الإشعارات' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
