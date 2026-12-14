import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * Teacher phase 4 on real browsers (mobile, tablet, desktop projects): the
 * memorization tab of an open session, recorded with the browser's own
 * geolocation (granted and placed at the school), in both directions, never
 * scrolling sideways. Sign-in and the mocked API live in ./teacher.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-1?tab=memorization';

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357, accuracy: 8 });
});

test('a Teacher records who recited the assignment, with the device location', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto(PAGE);

  const memorization = page.getByRole('region', { name: 'Memorization' });
  await expect(
    memorization.getByRole('region', { name: 'Scheduled for this session' }),
  ).toContainText('النبأ 1 – 5');
  await expectNoHorizontalOverflow(page);

  await memorization
    .getByRole('checkbox', {
      name: 'Omar Ahmed Mohamed Abdel Rahman recited the assignment as assigned',
    })
    .check();
  await expect(memorization.getByText('1 record not saved')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const save = page.waitForRequest(
    (request) =>
      request.method() === 'POST' &&
      request.url().endsWith('/recitation/sessions/session-1/records'),
  );
  await memorization.getByRole('button', { name: 'Save records' }).click();
  const body = (await save).postDataJSON() as {
    gps: { accuracyMeters: number };
    memorization: { studentId: string; range: { amount: number } }[];
    revision?: unknown;
  };
  expect(body.gps.accuracyMeters).toBeLessThanOrEqual(20);
  expect(body.revision).toBeUndefined();
  expect(body.memorization).toEqual([
    {
      studentId: 'student-omar',
      range: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 5, direction: 'FORWARD' },
    },
  ]);
});

test('the range form fits every screen, and the tab reads right to left', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto(PAGE);
  const memorization = page.getByRole('region', { name: 'Memorization' });
  await memorization.getByRole('button', { name: 'Another range: Yusuf Karim Saleh' }).click();
  const dialog = page.getByRole('dialog', { name: 'Record memorization for Yusuf Karim Saleh' });
  await expect(dialog.getByRole('textbox', { name: /Amount/ })).toHaveValue('5');
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  // Decided by the viewport, not by a one-shot isVisible(): right after a dialog closes the
  // header can still be hidden from the accessibility tree, which sent narrow screens down the
  // wide-screen branch. The menu button shows below the `lg` breakpoint (1024px).
  const narrow = (page.viewportSize()?.width ?? 1280) < 1024;
  if (narrow) {
    await page.getByRole('button', { name: 'Open navigation menu' }).click();
    await page
      .getByRole('dialog', { name: 'Navigation menu' })
      .getByRole('button', { name: 'Switch to العربية' })
      .click();
    await page.keyboard.press('Escape');
  } else {
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('region', { name: 'الحفظ' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
