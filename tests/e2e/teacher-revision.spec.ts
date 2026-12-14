import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * Teacher phase 5 on real browsers (mobile, tablet, desktop projects): the
 * revision tab of an open session (Surah An-Naba as a whole was scheduled),
 * recorded with the browser's own geolocation, and its two-form range dialog,
 * in both directions, never scrolling sideways. Sign-in and the mocked API
 * live in ./teacher.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-1?tab=revision';

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357, accuracy: 8 });
});

test('a Teacher records who revised the assignment, resent as it was entered', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto(PAGE);

  const revision = page.getByRole('region', { name: 'Revision' });
  await expect(revision.getByRole('region', { name: 'Scheduled for this session' })).toContainText(
    'النبأ 1 – 40',
  );
  await expectNoHorizontalOverflow(page);

  await revision
    .getByRole('checkbox', {
      name: 'Omar Ahmed Mohamed Abdel Rahman revised the assignment as assigned',
    })
    .check();
  await expect(revision.getByText('1 record not saved')).toBeVisible();

  const save = page.waitForRequest(
    (request) =>
      request.method() === 'POST' &&
      request.url().endsWith('/recitation/sessions/session-1/records'),
  );
  await revision.getByRole('button', { name: 'Save records' }).click();
  const body = (await save).postDataJSON() as {
    gps: { accuracyMeters: number };
    revision: { studentId: string; range: unknown }[];
    memorization?: unknown;
  };
  expect(body.gps.accuracyMeters).toBeLessThanOrEqual(20);
  expect(body.memorization).toBeUndefined();
  expect(body.revision).toEqual([
    { studentId: 'student-omar', range: { fromSurah: 78, toSurah: 78 } },
  ]);
});

test('the two-form range dialog fits every screen, and the tab reads right to left', async ({
  page,
}) => {
  await signInAsTeacher(page);
  await page.goto(PAGE);
  const revision = page.getByRole('region', { name: 'Revision' });
  await revision
    .getByRole('button', { name: 'Another range: Omar Ahmed Mohamed Abdel Rahman' })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Record revision for Omar Ahmed Mohamed Abdel Rahman',
  });
  await expect(dialog.getByRole('radio', { name: /From surah to surah/ })).toBeChecked();
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('radio', { name: /A start and an amount/ }).check();
  await expect(dialog.getByRole('textbox', { name: /Amount/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  // The menu button shows below the `lg` breakpoint (1024px); decided by the viewport,
  // not by a one-shot isVisible() right after a dialog closed.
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
  await expect(page.getByRole('region', { name: 'المراجعة' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
