import { expect, test } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';
import { signInAsTeacher } from './teacher';

/*
 * Teacher phase 7 on real browsers (mobile, tablet, desktop projects): the
 * exams the Teacher examines, and one student's result recorded while the
 * exam is in progress with the browser's own geolocation, in both
 * directions, never scrolling sideways. Sign-in and the mocked API live in
 * ./teacher.
 */

const OMAR = 'Omar Ahmed Mohamed Abdel Rahman';

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: 30.0444, longitude: 31.2357, accuracy: 8 });
});

test('an examiner opens the exam in progress and records a result, with the device location', async ({
  page,
}) => {
  await signInAsTeacher(page);
  await page.goto('/teacher/exams');
  await expect(page.getByRole('heading', { level: 1, name: 'Exams' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('link', { name: /^Exam of/ }).click();
  await expect(page).toHaveURL(/\/teacher\/exams\/exam-1$/);
  // Each group opens on its own page, where its students are examined.
  await page.getByRole('link', { name: /2 left/ }).click();
  await expect(page).toHaveURL(/\/teacher\/exams\/exam-1\/groups\/group-fajr$/);
  await expect(page.getByRole('progressbar', { name: 'Students examined' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: `Record the result of ${OMAR}` }).click();
  const dialog = page.getByRole('dialog', { name: `Result of ${OMAR}` });
  // One question at a time; Enter goes on to the next one, focused on its score.
  const score = dialog.getByRole('textbox', { name: /^Score/ });
  await expect(dialog.getByRole('heading', { name: 'Question 1 of 3' })).toBeVisible();
  await expect(score).toBeFocused();
  await score.fill('8');
  await score.press('Enter');
  await expect(dialog.getByRole('heading', { name: 'Question 2 of 3' })).toBeVisible();
  await expect(score).toBeFocused();
  await score.fill('9.5');
  await expectNoHorizontalOverflow(page);
  await score.press('Enter');
  await expect(dialog.getByRole('heading', { name: 'Question 3 of 3' })).toBeVisible();
  await score.fill('10');
  await expect(dialog.getByText('Total: 27.5 / 30')).toBeVisible();
  await dialog.getByRole('button', { name: 'Review the result' }).click();
  await expect(dialog.getByRole('heading', { name: 'Review before saving' })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const save = page.waitForRequest(
    (request) => request.method() === 'POST' && request.url().endsWith('/exams/exam-1/results'),
  );
  await dialog.getByRole('button', { name: 'Save the result' }).click();
  const body = (await save).postDataJSON() as {
    studentId: string;
    scores: number[];
    errors: { hiddenErrors: number; clearErrors: number; prompts: number }[];
    gps: { accuracyMeters: number };
  };
  expect(body.studentId).toBe('student-omar');
  expect(body.scores).toEqual([8, 9.5, 10]);
  // Every question's counters are sent; untouched, they stay at 0.
  expect(body.errors).toEqual([
    { hiddenErrors: 0, clearErrors: 0, prompts: 0 },
    { hiddenErrors: 0, clearErrors: 0, prompts: 0 },
    { hiddenErrors: 0, clearErrors: 0, prompts: 0 },
  ]);
  expect(body.gps.accuracyMeters).toBeLessThanOrEqual(20);
  await expect(dialog).toBeHidden();
});

test('the exam pages fit every screen, and read right to left', async ({ page }) => {
  await signInAsTeacher(page);
  await page.goto('/teacher/exams/exam-1');
  await expect(page.getByRole('link', { name: /2 left/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.goto('/teacher/exams/exam-1/groups/group-fajr');
  await expect(page.getByRole('button', { name: `Record the result of ${OMAR}` })).toBeVisible();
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
  await expect(page.getByRole('button', { name: `تسجيل نتيجة ${OMAR}` })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  // On a phone, the result takes the whole screen.
  await page.getByRole('button', { name: `تسجيل نتيجة ${OMAR}` }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('textbox', { name: /^الدرجة/ })).toBeFocused();
  await expectNoHorizontalOverflow(page);
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 640) {
    // Measured once the opening animation (a slight scale-up) is over.
    await expect
      .poll(async () => (await dialog.boundingBox())?.height ?? 0)
      .toBeGreaterThanOrEqual(viewport.height - 1);
  }
  await page.keyboard.press('Escape');
  await page.goto('/teacher/exams');
  await expect(page.getByRole('heading', { level: 1, name: 'الاختبارات' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
