import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * The public landing page on real browsers (mobile, tablet, desktop projects):
 * the Mushaf opening and its page turns, the recitation, contact instead of
 * self-registration, and both directions. The Mushaf pages are answered here
 * with a stand-in image (the tests do not depend on `npm run assets:landing`);
 * the recitation file is refused, so the page must say it is unavailable.
 */

const TITLE_EN = 'From the organization to the ayah, everything in its place.';
const TITLE_AR = 'من المؤسسة إلى الآية، كلُّ شيءٍ في موضعه.';
const OPEN_ON = (right: number, left: number) =>
  `The Madinah Mushaf, open at pages ${right} and ${left}`;
// A 1×1 WebP: enough for the book to treat the page as loaded.
const PAGE_STANDIN = Buffer.from(
  'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=',
  'base64',
);

async function serveAssets(page: Page) {
  await page.route('**/mushaf/pages/*.webp', (route) =>
    route.fulfill({ status: 200, contentType: 'image/webp', body: PAGE_STANDIN }),
  );
  await page.route('**/audio/*.mp3', (route) => route.abort());
}

test.describe('landing page', () => {
  test('opens the Mushaf on page 19, turns a page, with nothing scrolling sideways', async ({
    page,
  }) => {
    await serveAssets(page);
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1, name: TITLE_EN })).toBeVisible();
    // The cover, two riffled leaves, then page 19 (about five seconds).
    const mushaf = page.getByRole('figure', { name: OPEN_ON(19, 20) });
    await expect(mushaf).toBeVisible({ timeout: 10_000 });
    await expect(mushaf).toBeInViewport();
    await expectNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByRole('figure', { name: OPEN_ON(21, 22) })).toBeVisible();
    await page.getByRole('button', { name: 'Previous page' }).click();
    await expect(page.getByRole('figure', { name: OPEN_ON(19, 20) })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('offers WhatsApp and a call instead of creating an organization', async ({ page }) => {
    await serveAssets(page);
    await page.goto('/');

    const whatsapp = page.getByRole('link', { name: /Message us on WhatsApp/ }).first();
    await expect(whatsapp).toHaveAttribute('href', /^https:\/\/wa\.me\/201030150397\?text=/);
    await expect(page.getByRole('link', { name: 'Call us' }).first()).toHaveAttribute(
      'href',
      'tel:+201030150397',
    );
    await expect(page.locator('a[href="/register/organization"]')).toHaveCount(0);
  });

  test('says when the recitation is unavailable, and keeps the page usable', async ({ page }) => {
    await serveAssets(page);
    await page.goto('/');

    await expect(page.getByText("The recitation isn't available right now.")).toBeVisible({
      timeout: 10_000,
    });
    await page.getByRole('banner').getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('reads right to left in Arabic', async ({ page }) => {
    await serveAssets(page);
    await page.goto('/');
    // The header's switch (the page also offers the shared preference controls further down).
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();

    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('heading', { level: 1, name: TITLE_AR })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test('shows the Mushaf already open when motion is reduced', async ({ page }) => {
    await serveAssets(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    await expect(page.getByRole('figure', { name: OPEN_ON(19, 20) })).toBeVisible({
      timeout: 2000,
    });
  });
});
