import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * The Teacher dashboard on real browsers (mobile, tablet, desktop projects).
 * Sign-in and the mocked API live in ./teacher.
 */

test('a Teacher lands on the teacher dashboard, readable on every screen size and in both directions', async ({
  page,
}) => {
  await signInAsTeacher(page);
  await expect(page).toHaveURL(/\/teacher$/);
  const today = page.getByRole('region', { name: 'Today' });
  await expect(today.getByText('In session now')).toBeVisible();
  await expect(page.getByRole('region', { name: 'This week' })).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Your groups' }).getByText('18 students'),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
    // Only built pages are listed: dashboard, groups, weekly schedule, exams, Mushaf.
    await expect(
      drawer.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(5);
    await drawer.getByRole('button', { name: 'Switch to العربية' }).click();
    await page.keyboard.press('Escape');
  } else {
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(5);
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('region', { name: 'اليوم' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the teacher dashboard stays within the screen in the dark theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signInAsTeacher(page);
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('region', { name: 'Today' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('a Teacher cannot open the School Manager area', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto('/school/students');
  await expect(
    page.getByRole('heading', { name: 'This area belongs to another role' }),
  ).toBeVisible();
});
