import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * Teacher phase 6 on real browsers (mobile, tablet, desktop projects): the
 * evaluations tab of an open session (the shared memorization and the shared
 * revision were both scheduled, so all four categories are scored), saved with the
 * browser's own geolocation, in both directions, never scrolling sideways.
 * Sign-in and the mocked API live in ./teacher.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-1?tab=evaluations';
const OMAR = 'Omar Ahmed Mohamed Abdel Rahman';

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357, accuracy: 8 });
});

test('a Teacher scores a student in every category, with the device location', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto(PAGE);

  const evaluations = page.getByRole('region', { name: 'Evaluations' });
  // The fields show once the student is tapped.
  await expect(evaluations.getByRole('textbox')).toHaveCount(0);
  await evaluations.getByRole('button', { name: new RegExp(`^${OMAR}`) }).click();
  const omar = evaluations.getByRole('group', { name: `Scores of ${OMAR}` });
  await expect(omar.getByRole('textbox', { name: /^Memorization/ })).toBeFocused();
  await omar.getByRole('textbox', { name: /^Memorization/ }).fill('8');
  await omar.getByRole('textbox', { name: /^Revision/ }).fill('6');
  await omar.getByRole('textbox', { name: /^Performance/ }).fill('9.5');
  await omar.getByRole('textbox', { name: /^Tajweed/ }).fill('7');
  await expect(evaluations.getByText('1 evaluation not saved')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const save = page.waitForRequest(
    (request) =>
      request.method() === 'POST' &&
      request.url().endsWith('/evaluations/sessions/session-1/records'),
  );
  await evaluations.getByRole('button', { name: 'Save evaluations' }).click();
  const body = (await save).postDataJSON() as {
    gps: { accuracyMeters: number };
    records: unknown[];
  };
  expect(body.gps.accuracyMeters).toBeLessThanOrEqual(20);
  expect(body.records).toEqual([
    {
      studentId: 'student-omar',
      scores: [
        { category: 'MEMORIZATION', score: 8 },
        { category: 'REVISION', score: 6 },
        { category: 'PERFORMANCE', score: 9.5 },
        { category: 'TAJWEED', score: 7 },
      ],
    },
  ]);
});

test('the evaluation sheet fits every screen, and reads right to left', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto(PAGE);
  await expect(page.getByRole('region', { name: 'Scores' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // The menu button shows below the `lg` breakpoint (1024px).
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
  await page.getByRole('button', { name: new RegExp(`^${OMAR}`) }).click();
  await expect(page.getByRole('group', { name: `درجات ${OMAR}` })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
