import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * Teacher phase 2 on real browsers (mobile, tablet, desktop projects): the
 * groups, a group's tabs, a student, a session (with the cancel dialog) and the
 * weekly schedule, in both directions, never scrolling sideways.
 * Sign-in and the mocked API live in ./teacher.
 */

test('a Teacher opens a group from the dashboard and reads its students, schedule and sessions', async ({
  page,
}) => {
  await signInAsTeacher(page);

  await page
    .getByRole('region', { name: 'Your groups' })
    .getByRole('link', { name: /^Al Fajr Circle/ })
    .click();
  await expect(page).toHaveURL(/\/teacher\/groups\/group-fajr$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Al Fajr Circle');
  await expect(page.getByText('Omar Ahmed Mohamed Abdel Rahman')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('tab', { name: 'Weekly schedule' }).click();
  await expect(page.getByRole('list', { name: 'Weekly schedule' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('tab', { name: 'Sessions' }).click();
  await expect(page.getByText('Dec 2, 2026')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('a Teacher reads a student and a session, and the cancel dialog fits the screen', async ({
  page,
}) => {
  await signInAsTeacher(page);

  await page.goto('/teacher/groups/group-fajr/students/student-omar');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed Abdel Rahman' }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/teacher/groups/group-fajr/sessions/session-1');
  await expect(page.getByRole('region', { name: 'Timeline' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel session' }).click();
  const dialog = page.getByRole('dialog', { name: 'Cancel this session?' });
  await expect(dialog).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await dialog.getByRole('button', { name: 'Keep the session' }).click();
  await expect(dialog).toBeHidden();
});

test('the weekly schedule stays within the screen in both directions', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto('/teacher/schedule');
  await expect(page.getByRole('heading', { level: 1, name: 'Your weekly schedule' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
    await drawer.getByRole('button', { name: 'Switch to العربية' }).click();
    await page.keyboard.press('Escape');
  } else {
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1, name: 'جدولك الأسبوعي' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
