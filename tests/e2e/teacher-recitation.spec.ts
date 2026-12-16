import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * The Teacher's memorization and revision on real browsers (mobile, tablet,
 * desktop projects): one tab of an open session (Swagger 0.85.0,
 * `/recitation/sessions/{id}`). A collective group shows the group's part
 * only; in an individual group both kinds are staged per student and saved in
 * ONE request with the browser's own geolocation (granted and placed at the
 * school), the range dialogs of both kinds, in both directions, never
 * scrolling sideways.
 * Sign-in and the mocked API live in ./teacher.
 */

const PAGE = '/teacher/groups/group-fajr/sessions/session-1?tab=recitation';
const OMAR = 'Omar Ahmed Mohamed Abdel Rahman';

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357, accuracy: 8 });
});

test('a collective group shows the group’s memorization and revision only', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto(PAGE);

  const recitation = page.getByRole('region', { name: 'Memorization and revision' });
  const scheduled = recitation.getByRole('region', { name: 'Scheduled for this session' });
  await expect(scheduled).toContainText('النبأ 1 – 5');
  await expect(scheduled).toContainText('النبأ 1 – 40');
  // No sheet per student: their recitation is recorded with their evaluation.
  await expect(recitation.getByRole('region', { name: 'Recorded in this session' })).toHaveCount(0);
  await expect(recitation.getByRole('checkbox')).toHaveCount(0);
  await expect(recitation.getByRole('link', { name: 'Open the evaluations' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('in an individual group, a Teacher records memorization and revision together, with one device location', async ({
  page,
}) => {
  await signInAsTeacher(page, { learningMode: 'INDIVIDUAL' });
  await page.goto(PAGE);

  const recitation = page.getByRole('region', { name: 'Memorization and revision' });
  await expect(recitation.getByRole('checkbox')).toHaveCount(0);

  // "Another range" opens on the student's own assignment: added unchanged, as assigned.
  await recitation.getByRole('button', { name: `Another range (Memorization): ${OMAR}` }).click();
  let dialog = page.getByRole('dialog', { name: `Record memorization for ${OMAR}` });
  await expect(dialog.getByRole('textbox', { name: /Amount/ })).toHaveValue('5');
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await recitation.getByRole('button', { name: `Another range (Revision): ${OMAR}` }).click();
  dialog = page.getByRole('dialog', { name: `Record revision for ${OMAR}` });
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await expect(recitation.getByText('2 records not saved')).toBeVisible();
  await expect(recitation.getByText('Memorization: 1, revision: 1')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const save = page.waitForRequest(
    (request) =>
      request.method() === 'POST' &&
      request.url().endsWith('/recitation/sessions/session-1/records'),
  );
  await recitation.getByRole('button', { name: 'Save memorization and revision' }).click();
  const body = (await save).postDataJSON() as {
    gps: { accuracyMeters: number };
    memorization: { studentId: string; range: unknown }[];
    revision: { studentId: string; range: unknown }[];
  };
  expect(body.gps.accuracyMeters).toBeLessThanOrEqual(20);
  expect(body.memorization).toEqual([
    {
      studentId: 'student-omar',
      range: { start: { surah: 78, ayah: 1 }, unit: 'AYAHS', amount: 5, direction: 'FORWARD' },
    },
  ]);
  expect(body.revision).toEqual([
    { studentId: 'student-omar', range: { fromSurah: 78, toSurah: 78 } },
  ]);
});

test('both range dialogs fit every screen, a staged range shows, and the tab reads right to left', async ({
  page,
}) => {
  await signInAsTeacher(page, { learningMode: 'INDIVIDUAL' });
  await page.goto(PAGE);
  const recitation = page.getByRole('region', { name: 'Memorization and revision' });

  await recitation.getByRole('button', { name: `Another range (Memorization): ${OMAR}` }).click();
  let dialog = page.getByRole('dialog', { name: `Record memorization for ${OMAR}` });
  await expect(dialog.getByRole('textbox', { name: /Amount/ })).toHaveValue('5');
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();

  await recitation.getByRole('button', { name: `Another range (Revision): ${OMAR}` }).click();
  dialog = page.getByRole('dialog', { name: `Record revision for ${OMAR}` });
  await expect(dialog.getByRole('radio', { name: /From surah to surah/ })).toBeChecked();
  await dialog.getByRole('radio', { name: /A start and an amount/ }).check();
  await expect(dialog.getByRole('textbox', { name: /Amount/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('radio', { name: /From surah to surah/ }).check();
  await dialog.getByRole('button', { name: 'Add' }).click();
  await expect(dialog).toBeHidden();
  await expect(
    recitation.getByRole('group', { name: `Revision: ${OMAR}` }).getByText('Not saved yet'),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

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
  await expect(page.getByRole('region', { name: 'الحفظ والمراجعة' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
