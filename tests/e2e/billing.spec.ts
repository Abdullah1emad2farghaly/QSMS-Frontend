import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * School Manager phase 6 (subscriptions & payments) on real browsers (mobile,
 * tablet, desktop projects). API mocked with page.route() in the Swagger
 * shapes; the mock keeps the state the API would after each change, and the
 * page only shows it after reading it again. There are no amounts anywhere.
 */

const HOUR = 3_600_000;
const SCHOOL = {
  id: '9a4e7c21-6d03-4b58-8e1f-0c2d5b7a3f64',
  kind: 'SCHOOL',
  organizationId: '7c1d5e93-2b8a-4f60-a1d4-9e3b6c0f8a21',
  administrativeUnitId: null,
  name: 'Al-Huda Quran School',
};

const MANAGER_ID = '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10';
const session = {
  tokenType: 'Bearer',
  accessToken: 'e2e-access',
  accessTokenExpiresAt: new Date(Date.now() + HOUR).toISOString(),
  refreshToken: 'e2e-refresh',
  refreshTokenExpiresAt: new Date(Date.now() + 720 * HOUR).toISOString(),
  user: { id: MANAGER_ID, phone: '+201001234567', fullName: 'Ahmed Ali Hassan' },
  mustChangePassword: false,
  roles: ['SCHOOL_MANAGER'],
  activeRole: 'SCHOOL_MANAGER',
  schoolId: SCHOOL.id,
  entityKind: 'SCHOOL',
  activeEntity: SCHOOL,
  availableEntities: [SCHOOL],
  autoSelected: true,
  selectionRequired: false,
};

/** The current billing month in Africa/Cairo (`YYYY-MM`), as the API counts it. */
function cairoMonth(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970';
  const month = parts.find((part) => part.type === 'month')?.value ?? '01';
  return `${year}-${month}`;
}
const MONTH = cairoMonth();

const GROUP_ID = 'e4a1c3b2-5d6f-4a7b-8c9d-0e1f2a3b4c5d';
const GROUP_NAME = 'Al Fajr Circle for the memorization of Juz Amma';
const STUDENT = {
  id: 'c2e6d7b9-2a3f-4b4c-8d9e-8f7a6b5c4d3e',
  fullName: 'Omar Abdelrahman Mohamed Abdelaziz',
};
const SUBSCRIPTION_ID = 'a8b7c6d5-e4f3-4a2b-9c1d-0e9f8a7b6c5d';
const PAYMENT_ID = 'd4c3b2a1-f0e9-4d8c-b7a6-5f4e3d2c1b0a';
const COLLECTOR = {
  userId: 'b1d5c6a8-1f2e-4a3b-9c8d-7e6f5a4b3c2d',
  organizationId: SCHOOL.organizationId,
  name: 'Hassan Ali Mahmoud',
  phone: '+201007778889',
  schoolIds: [SCHOOL.id],
};
const DAY = {
  present: 0,
  absent: 0,
  pending: 0,
  total: 0,
  presentPercentage: 0,
  absentPercentage: 0,
};
const meta = (total: number) => ({ page: 1, pageSize: 20, total, totalPages: 1 });

async function signInAsSchoolManager(page: Page) {
  let status: 'UNPAID' | 'PAID' = 'UNPAID';
  let payment: Record<string, unknown> | null = null;

  const subscription = () => ({
    id: SUBSCRIPTION_ID,
    studentId: STUDENT.id,
    studentName: STUDENT.fullName,
    schoolId: SCHOOL.id,
    month: MONTH,
    status,
    createdAt: '2026-12-01T06:00:00.000Z',
    paidAt: status === 'PAID' ? '2026-12-02T09:30:00.000Z' : null,
    waivedAt: null,
    updatedAt: '2026-12-01T06:00:00.000Z',
  });

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;

    if (key === `POST /payments/subscriptions/${SUBSCRIPTION_ID}`) {
      status = 'PAID';
      payment = {
        id: PAYMENT_ID,
        subscriptionId: SUBSCRIPTION_ID,
        studentId: STUDENT.id,
        schoolId: SCHOOL.id,
        month: MONTH,
        method: 'CASH',
        status: 'SUCCESSFUL',
        recordedBy: MANAGER_ID,
        recordedAt: '2026-12-02T09:30:00.000Z',
        reversedBy: null,
        reversedAt: null,
        reversalReason: null,
        updatedAt: '2026-12-02T09:30:00.000Z',
      };
    }
    if (key === `POST /payments/${PAYMENT_ID}/reverse` && payment) {
      const body = request.postDataJSON() as { reason: string };
      status = 'UNPAID';
      payment = {
        ...payment,
        status: 'REVERSED',
        reversedBy: MANAGER_ID,
        reversedAt: '2026-12-03T09:30:00.000Z',
        reversalReason: body.reason,
      };
    }

    const paid = status === 'PAID' ? 1 : 0;
    const payments = payment ? [payment] : [];
    const answers: Record<string, { data: unknown; meta?: unknown; status?: number }> = {
      'POST /auth/login': { data: session },
      'POST /auth/refresh': { data: session },
      [`GET /schools/${SCHOOL.id}/dashboard`]: {
        data: {
          schoolId: SCHOOL.id,
          school: { id: SCHOOL.id, code: 'SC-000001', name: SCHOOL.name, status: 'ACTIVE' },
          date: '2026-12-01',
          timeZone: 'Africa/Cairo',
          generatedAt: '2026-12-01T08:00:00.000Z',
          statistics: {
            activeStudents: 1,
            activeTeachers: 1,
            activeGroups: 1,
            groupsWithOpenSession: 0,
          },
          teacherAttendance: DAY,
          studentAttendance: DAY,
        },
      },
      [`GET /subscriptions/schools/${SCHOOL.id}/groups`]: {
        data: [
          {
            groupId: GROUP_ID,
            groupName: GROUP_NAME,
            month: MONTH,
            subscriptionsCreated: true,
            paidStudents: paid,
            unpaidStudents: 1 - paid,
            waivedStudents: 0,
            withoutSubscription: 0,
            totalStudents: 1,
          },
        ],
        meta: meta(1),
      },
      [`GET /subscriptions/schools/${SCHOOL.id}/groups/${GROUP_ID}/students`]: {
        data: [
          {
            studentId: STUDENT.id,
            studentName: STUDENT.fullName,
            month: MONTH,
            subscriptionId: SUBSCRIPTION_ID,
            status,
            hasSubscription: true,
          },
        ],
        meta: meta(1),
      },
      [`GET /subscriptions/schools/${SCHOOL.id}`]: { data: [subscription()], meta: meta(1) },
      [`GET /subscriptions/${SUBSCRIPTION_ID}`]: { data: subscription() },
      [`POST /payments/subscriptions/${SUBSCRIPTION_ID}`]: { data: payment, status: 201 },
      [`GET /payments/schools/${SCHOOL.id}`]: { data: payments, meta: meta(payments.length) },
      [`GET /payments/${PAYMENT_ID}`]: { data: payment },
      [`POST /payments/${PAYMENT_ID}/reverse`]: { data: payment },
      [`GET /subscriptions/schools/${SCHOOL.id}/collectors`]: {
        data: [COLLECTOR],
        meta: meta(1),
      },
      [`GET /students/${STUDENT.id}`]: {
        data: {
          id: STUDENT.id,
          schoolId: SCHOOL.id,
          organizationId: SCHOOL.organizationId,
          parentId: '5d8e2a14-7b36-4c09-9f21-a8c4e6b0d173',
          fullName: STUDENT.fullName,
          nationalId: '30001010123456',
          gender: 'MALE',
          joinDate: '2026-10-18',
          status: 'ACTIVE',
          address: {
            administrativeUnitId: null,
            villageName: null,
            since: '2026-09-01T08:00:00.000Z',
          },
          createdAt: '2026-10-18T08:00:00.000Z',
          updatedAt: '2026-10-18T08:00:00.000Z',
          groupId: GROUP_ID,
          groupName: GROUP_NAME,
        },
      },
      [`GET /students/schools/${SCHOOL.id}`]: { data: [], meta: meta(0) },
    };
    const answer = answers[key];
    await route.fulfill({
      status: answer ? (answer.status ?? 200) : 501,
      contentType: 'application/json',
      body: JSON.stringify(
        answer
          ? { success: true, data: answer.data, ...(answer.meta ? { meta: answer.meta } : {}) }
          : { success: false, error: { code: 'NOT_MOCKED', message: key, locale: 'en' } },
      ),
    });
  });

  await page.goto('/login');
  await page.getByLabel('Phone number').fill('01001234567');
  await page.getByLabel('Password', { exact: true }).fill('secret1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1, name: SCHOOL.name })).toBeVisible();
}

async function switchToArabic(page: Page) {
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
}

test('the billing pages fit every screen, in both directions', async ({ page }) => {
  await signInAsSchoolManager(page);
  const pages: { path: string; ready: (page: Page) => Promise<void> }[] = [
    {
      path: '/school/billing',
      ready: (page) => expect(page.getByRole('link', { name: GROUP_NAME })).toBeVisible(),
    },
    {
      path: '/school/billing/subscriptions',
      ready: (page) => expect(page.getByText(STUDENT.fullName).first()).toBeVisible(),
    },
    {
      path: `/school/billing/subscriptions/${SUBSCRIPTION_ID}`,
      ready: (page) =>
        expect(page.getByRole('heading', { level: 1 })).toContainText(STUDENT.fullName),
    },
    {
      path: '/school/billing/payments',
      // No payment yet: the empty list (phones and tablets show rows as a list, not a table).
      ready: (page) => expect(page.getByText(/No payments yet|لا توجد دفعات بعد/)).toBeVisible(),
    },
    {
      path: '/school/billing/collectors',
      ready: (page) => expect(page.getByText(COLLECTOR.name)).toBeVisible(),
    },
  ];
  for (const direction of ['ltr', 'rtl'] as const) {
    if (direction === 'rtl') await switchToArabic(page);
    for (const { path, ready } of pages) {
      await page.goto(path);
      await ready(page);
      await expectNoHorizontalOverflow(page);
    }
  }
});

test('a cash payment is recorded from the overview, then reversed with a reason and kept as history', async ({
  page,
}) => {
  await signInAsSchoolManager(page);
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' }).last();
  await nav.getByRole('link', { name: 'Subscriptions & payments' }).click();
  await expect(page).toHaveURL(/\/school\/billing$/);

  await page.getByRole('button', { name: 'Show students' }).click();
  await page.getByRole('button', { name: `Record a payment for ${STUDENT.fullName}` }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Months are paid in order');
  const request = page.waitForRequest((candidate) =>
    candidate.url().endsWith(`/payments/subscriptions/${SUBSCRIPTION_ID}`),
  );
  await confirm.getByRole('button', { name: 'Record cash payment' }).click();
  expect((await request).postDataJSON()).toEqual({ method: 'CASH' });
  // Only after the API answers again: the subscription is paid, so it cannot be paid twice.
  await expect(
    page.getByRole('button', { name: `Record a payment for ${STUDENT.fullName}` }),
  ).toBeHidden();

  await page.goto(`/school/billing/subscriptions/${SUBSCRIPTION_ID}`);
  await page.getByRole('button', { name: 'Reverse payment' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: /Reason/ }).fill('  Recorded twice  ');
  const reverse = page.waitForRequest((candidate) =>
    candidate.url().endsWith(`/payments/${PAYMENT_ID}/reverse`),
  );
  await dialog.getByRole('button', { name: 'Reverse payment' }).click();
  expect((await reverse).postDataJSON()).toEqual({ reason: 'Recorded twice' });

  const history = page.getByRole('region', { name: 'Payments' });
  await expect(history).toContainText('Reversed');
  await expect(history).toContainText('Recorded twice');
  await expect(
    page.getByRole('button', { name: `Record a payment for ${STUDENT.fullName}` }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('ending a collector link says the account and other schools are untouched', async ({
  page,
}) => {
  await signInAsSchoolManager(page);
  await page.goto('/school/billing/collectors');
  await page.getByRole('button', { name: `End ${COLLECTOR.name}'s link to your school` }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Their account is not deleted');
  await expect(dialog).toContainText('links to other schools are not changed');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
});
