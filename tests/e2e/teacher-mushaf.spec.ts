import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * The Teacher's Mushaf on real browsers (mobile, tablet, desktop projects):
 * the index, a surah and a page, a range opened from the session, and the
 * start ayah chosen from the text, in both directions, never scrolling
 * sideways. The Quran texts are stand-ins served by the mocked API in
 * ./teacher; without the KFGQPC font file the reader uses its fallback fonts.
 */

test('a Teacher opens a surah from the index, chooses an ayah and turns to its page', async ({
  page,
}) => {
  await signInAsTeacher(page);
  await page.goto('/teacher/mushaf');
  await expect(page.getByRole('heading', { level: 1, name: 'Mushaf' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('link', { name: /النبأ/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'النبأ' })).toBeVisible();
  const ayah = page.getByRole('button', { name: /يملأ السطر 12$/ });
  await ayah.click();
  await expect(ayah).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/\?ayah=12$/);
  await expectNoHorizontalOverflow(page);

  await page.getByRole('link', { name: 'Page view' }).click();
  await expect(page).toHaveURL(/\/teacher\/mushaf\/pages\/582$/);
  await expect(page.getByText(/يملأ السطر 30$/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the Mushaf fits every screen in Arabic', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto('/teacher/mushaf/surahs/78');
  await expect(page.getByRole('heading', { level: 1, name: 'النبأ' })).toBeVisible();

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
  await expect(page.getByRole('heading', { level: 1, name: 'سورة النبأ' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  // A full reload keeps the language; the hizb list is opened from its tab.
  await page.goto('/teacher/mushaf');
  await expect(page.getByRole('heading', { level: 1, name: 'المصحف' })).toBeVisible();
  await page.getByRole('tab', { name: 'الأحزاب' }).click();
  await expect(page.getByRole('heading', { level: 3, name: /^الحزب/ }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /الربع/ }).first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the start of a memorization range is chosen from the text, and the range opens in the Mushaf', async ({
  page,
}) => {
  // An individual group: each student has their own lanes on the recitation tab.
  await signInAsTeacher(page, { learningMode: 'INDIVIDUAL' });
  await page.goto('/teacher/groups/group-fajr/sessions/session-1?tab=recitation');
  const recitation = page.getByRole('region', { name: 'Memorization and revision' });
  // The student's own assignment links to the Mushaf (a collective group links the group's).
  const omarMemorization = recitation.getByRole('group', {
    name: 'Memorization: Omar Ahmed Mohamed Abdel Rahman',
  });
  await expect(
    omarMemorization.getByRole('link', { name: /Show in the Mushaf/ }).first(),
  ).toHaveAttribute('href', '/teacher/mushaf/surahs/78?from=1&until=78:5');

  await recitation
    .getByRole('button', { name: 'Another range (Memorization): Omar Ahmed Mohamed Abdel Rahman' })
    .click();
  const dialog = page.getByRole('dialog', {
    name: 'Record memorization for Omar Ahmed Mohamed Abdel Rahman',
  });
  await dialog.getByRole('button', { name: 'Choose from the text' }).click();
  const picker = page.getByRole('dialog', { name: 'Choose the starting ayah' });
  await expect(picker.getByRole('button', { name: /يملأ السطر 9$/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await picker.getByRole('button', { name: /يملأ السطر 9$/ }).click();
  await expect(picker).toBeHidden();
  await expect(dialog.getByRole('textbox', { name: /Starting ayah/ })).toHaveValue('9');
  await expect(dialog.getByText(/يملأ السطر 9$/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/teacher/mushaf/surahs/78?from=1&until=78:5');
  await expect(page.getByText(/^Highlighted: from/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
