import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsParent } from './parent';

/*
 * The Parent dashboard on real browsers (mobile, tablet, desktop projects).
 * Sign-in and the mocked API live in ./parent.
 */

test('a Parent lands on the parent dashboard, readable on every screen size and in both directions', async ({
  page,
}) => {
  await signInAsParent(page);
  await expect(page).toHaveURL(/\/parent$/);
  const children = page.getByRole('region', { name: 'Your children' });
  await expect(children.getByText('Omar Ahmed Mohamed Abdel Rahman')).toBeVisible();
  await expect(children.getByText('Not in a group now')).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Your details' }).getByText('Barmasha'),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    const drawer = page.getByRole('dialog', { name: 'Navigation menu' });
    // Only built pages are listed: the dashboard, the exam schedule and the reports.
    await expect(
      drawer.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(3);
    await drawer.getByRole('button', { name: 'Switch to العربية' }).click();
    await page.keyboard.press('Escape');
  } else {
    await expect(
      page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link'),
    ).toHaveCount(3);
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('region', { name: 'أبناؤك' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('the parent dashboard stays within the screen in the dark theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await signInAsParent(page);
  await expect(page.locator('html')).toHaveClass(/dark/);
  await expect(page.getByRole('region', { name: 'Your children' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('a Parent cannot open the Teacher area', async ({ page }) => {
  await signInAsParent(page);
  await page.goto('/teacher');
  await expect(
    page.getByRole('heading', { name: 'This area belongs to another role' }),
  ).toBeVisible();
});

test('a Parent opens a child with their group and weekly schedule, on every screen size', async ({
  page,
}) => {
  await signInAsParent(page);
  await page
    .getByRole('region', { name: 'Your children' })
    .getByRole('link', { name: 'Omar Ahmed Mohamed Abdel Rahman' })
    .click();
  await expect(page).toHaveURL(/\/parent\/children\/student-omar$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Omar Ahmed Mohamed Abdel Rahman' }),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Group' }).getByText('Khaled Ahmed Hassan'),
  ).toBeVisible();
  await expect(
    page.getByRole('region', { name: 'Weekly schedule' }).getByRole('listitem'),
  ).toHaveCount(7);
  await expectNoHorizontalOverflow(page);
});

test("a Parent reads a child's attendance, on every screen size", async ({ page }) => {
  await signInAsParent(page);
  await page.goto('/parent/children/student-omar?tab=attendance');
  const list = page.getByRole('list', { name: 'Attendance' });
  await expect(list.getByText('Present')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("a Parent reads a child's memorization, on every screen size", async ({ page }) => {
  await signInAsParent(page);
  await page.goto('/parent/children/student-omar?tab=memorization');
  const list = page.getByRole('list', { name: 'Memorization' });
  await expect(list.getByText('النبأ 1 – 16')).toBeVisible();
  await expect(list.getByText('Matches the assignment')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("a Parent reads a child's evaluations, on every screen size", async ({ page }) => {
  await signInAsParent(page);
  await page.goto('/parent/children/student-omar?tab=evaluations');
  const list = page.getByRole('list', { name: 'Evaluations' });
  await expect(list.getByText('8.5 / 10')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("a Parent reads a child's exam results and the exam schedule, on every screen size", async ({
  page,
}) => {
  await signInAsParent(page);
  await page.goto('/parent/children/student-omar?tab=exams');
  await expect(page.getByRole('list', { name: 'Exams' }).getByText('24.5')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/parent/exams');
  const schedule = page.getByRole('list', { name: 'Exam schedule' });
  await expect(schedule.getByText('Specific groups')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("a Parent reads their report, a child's report and its sessions, on every screen size", async ({
  page,
}) => {
  await signInAsParent(page);
  await page.goto('/parent/reports');
  await expect(
    page.getByRole('article', { name: 'Omar Ahmed Mohamed Abdel Rahman' }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto('/parent/reports/children/student-omar');
  await expect(page.getByText('Al-Huda Quran School')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Session by session (0.91.0): one card per session, readable on a phone.
  await page.getByRole('link', { name: 'Session by session' }).click();
  await expect(page).toHaveURL(/\/parent\/reports\/children\/student-omar\/sessions/);
  await expect(page.getByRole('article', { name: 'Saturday, December 5, 2026' })).toBeVisible();
  await expect(page.getByText('Different from the assignment')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
