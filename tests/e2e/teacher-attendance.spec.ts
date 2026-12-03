import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * Teacher phase 3 on real browsers (mobile, tablet, desktop projects): the
 * attendance of an open session with the browser's own geolocation (granted
 * and placed at the school), in both directions, never scrolling sideways.
 * Sign-in and the mocked API live in ./teacher.
 */

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357, accuracy: 8 });
});

test('a Teacher checks in and saves the students’ attendance with the device location', async ({
  page,
}) => {
  await signInAsTeacher(page);
  await page.goto('/teacher/groups/group-fajr/sessions/session-1');

  const attendance = page.getByRole('region', { name: 'Attendance' });
  await expect(attendance.getByRole('region', { name: 'Students' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const checkIn = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().endsWith('/teacher/check-in'),
  );
  await attendance.getByRole('button', { name: 'Check in' }).click();
  const checkInBody = (await checkIn).postDataJSON() as { gps: { accuracyMeters: number } };
  expect(checkInBody.gps.accuracyMeters).toBeLessThanOrEqual(20);
  // The toast itself; the toaster's live region repeats it after "Notifications".
  await expect(page.getByText('You are checked in.', { exact: true })).toBeVisible();

  await attendance
    .getByRole('group', { name: 'Attendance of Omar Ahmed Mohamed Abdel Rahman' })
    .getByRole('button', { name: 'Present' })
    .click();
  await attendance.getByRole('button', { name: 'Mark the rest present' }).click();
  await expect(attendance.getByText('2 changes not saved')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const save = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().endsWith('/students'),
  );
  await attendance.getByRole('button', { name: 'Save attendance' }).click();
  const body = (await save).postDataJSON() as { records: { studentId: string; status: string }[] };
  expect(body.records).toEqual([
    { studentId: 'student-omar', status: 'PRESENT' },
    { studentId: 'student-yusuf', status: 'PRESENT' },
  ]);
  await expect(page.getByText(/^Attendance saved:/)).toBeVisible();
});

test('the attendance sheet stays within the screen in Arabic', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto('/teacher/groups/group-fajr/sessions/session-1');
  await expect(page.getByRole('region', { name: 'Students' })).toBeVisible();

  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) {
    await menuButton.click();
    await page
      .getByRole('dialog', { name: 'Navigation menu' })
      .getByRole('button', { name: 'Switch to العربية' })
      .click();
    await page.keyboard.press('Escape');
  } else {
    await page.getByRole('banner').getByRole('button', { name: 'Switch to العربية' }).click();
  }
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('region', { name: 'الحضور' })).toBeVisible();
  await page
    .getByRole('region', { name: 'الطلاب' })
    .getByRole('button', { name: 'تسجيل الباقين حاضرين' })
    .click();
  await expectNoHorizontalOverflow(page);
});
