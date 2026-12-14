import { expect, test, type Page } from '@playwright/test';

import { expectNoHorizontalOverflow } from './layout';

/*
 * School Manager phase 8 (Excel import and activity log) on real browsers
 * (mobile, tablet, desktop projects). API mocked with page.route() in the
 * Swagger shapes; the mock keeps the state the API would after each call.
 */

const HOUR = 3_600_000;
const SCHOOL = {
  id: '9a4e7c21-6d03-4b58-8e1f-0c2d5b7a3f64',
  kind: 'SCHOOL',
  organizationId: '7c1d5e93-2b8a-4f60-a1d4-9e3b6c0f8a21',
  administrativeUnitId: null,
  name: 'Al-Huda Quran School',
};
const USER_ID = '3f6b1d52-8a4e-4c1b-9d77-2b6f0c9a1e10';
const session = {
  tokenType: 'Bearer',
  accessToken: 'e2e-access',
  accessTokenExpiresAt: new Date(Date.now() + HOUR).toISOString(),
  refreshToken: 'e2e-refresh',
  refreshTokenExpiresAt: new Date(Date.now() + 720 * HOUR).toISOString(),
  user: { id: USER_ID, phone: '+201001234567', fullName: 'Ahmed Ali Hassan' },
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
const PREVIEW_ID = 'c3d81f6a-52b4-4e97-8a10-7b9e2d4f6c05';
const BLOCKED_ID = 'd4e92a7b-63c5-4f08-9b21-8c0f3e5a7d16';
const DAY = {
  present: 0,
  absent: 0,
  pending: 0,
  total: 0,
  presentPercentage: 0,
  absentPercentage: 0,
};

const row = (rowNumber: number, name: string, status = 'OK', decision: string | null = 'NEW') => ({
  rowNumber,
  status,
  student: { name, nationalId: '30001010123456', gender: 'MALE', decision },
  parent: {
    name: 'Ahmed Mohamed Ali Abdelrahman',
    phone: '+201012345678',
    address: 'Barmasha, Al-Adwa',
    decision: 'EXISTING',
  },
  teacher: { name: 'Khaled Ahmed Hassan', phone: '+201098765432', decision: 'NEW' },
  group: {
    name: 'Al Fajr Circle for the memorization of Juz Amma',
    decision: 'NEW',
    learningMode: 'GROUP',
    progression: 'FORWARD',
    startingSurah: 78,
    schedule: {
      slots: [{ day: 'SATURDAY', startTime: '16:00', endTime: '17:00' }],
      display: { ar: 'السبت 16:00-17:00', en: 'Saturday 16:00-17:00' },
    },
  },
  issues: [],
});

const summary = {
  totalRows: 2,
  rowsOk: 2,
  rowsWithWarnings: 0,
  rowsWithErrors: 0,
  rowsWithConflicts: 0,
  newUsers: 3,
  existingUsers: 1,
  newStudents: 2,
  existingStudents: 0,
  newParents: 0,
  existingParents: 1,
  newTeachers: 1,
  existingTeachers: 0,
  newGroups: 1,
  existingGroups: 0,
  errors: 0,
  conflicts: 0,
  warnings: 0,
};

async function signInAsSchoolManager(page: Page) {
  let status: 'PENDING' | 'CONFIRMED' = 'PENDING';

  const preview = () => ({
    id: PREVIEW_ID,
    schoolId: SCHOOL.id,
    status,
    language: 'en',
    fileName: 'students-december.xlsx',
    canConfirm: status === 'PENDING',
    blocking: 0,
    createdAt: '2026-12-02T08:00:00.000Z',
    expiresAt: '2026-12-03T08:00:00.000Z',
    summary,
    issues: [],
    rows:
      status === 'PENDING'
        ? {
            items: [
              row(2, 'Omar Abdelrahman Mohamed Abdelaziz'),
              row(3, 'Hoda Samia Hassan Ibrahim'),
            ],
            page: 1,
            pageSize: 50,
            total: 2,
          }
        : { items: [], page: 1, pageSize: 50, total: 0 },
    result:
      status === 'CONFIRMED'
        ? {
            studentsCreated: 2,
            studentsReused: 0,
            parentsCreated: 0,
            parentsReused: 1,
            teachersCreated: 1,
            teachersReused: 0,
            groupsCreated: 1,
            groupsReused: 0,
            slotsCreated: 1,
            assignmentsCreated: 2,
          }
        : null,
  });

  const blocked = {
    ...preview(),
    id: BLOCKED_ID,
    canConfirm: false,
    blocking: 1,
    summary: { ...summary, rowsOk: 1, rowsWithErrors: 1, errors: 1 },
    issues: [
      {
        rowNumber: 3,
        column: 'studentNationalId',
        severity: 'ERROR',
        code: 'INVALID_STUDENT_NATIONAL_ID',
        params: {},
        message: {
          ar: 'الرقم القومي للطالب غير صالح: يجب أن يكون 14 رقمًا.',
          en: "The student's National ID is not valid: it must have 14 digits.",
        },
      },
    ],
    rows: {
      items: [
        row(2, 'Omar Abdelrahman Mohamed Abdelaziz'),
        row(3, 'Hoda Samia Hassan Ibrahim', 'ERROR', null),
      ],
      page: 1,
      pageSize: 50,
      total: 2,
    },
  };

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, '');
    const key = `${request.method()} ${path}`;
    if (key === `POST /excel-imports/previews/${PREVIEW_ID}/confirm`) status = 'CONFIRMED';

    const record = (id: string, action: string, name: string, minutes: number) => ({
      id,
      actorUserId: USER_ID,
      actorName: 'Ahmed Ali Hassan',
      action,
      module: 'students',
      entityType: 'Student',
      entityTypeName: { ar: 'طالب', en: 'Student' },
      entityId: '5b7c9d1e-2f3a-4b5c-8d6e-7f8a9b0c1d2e',
      entityName: name,
      before: null,
      after: { fullName: name, status: 'ACTIVE' },
      ipAddress: '10.0.0.7',
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
      organizationId: SCHOOL.organizationId,
      organizationName: 'Al-Furqan Foundation',
      schoolId: SCHOOL.id,
      schoolName: SCHOOL.name,
      timestamp: new Date(Date.parse('2026-12-02T09:00:00.000Z') - minutes * 60_000).toISOString(),
      // 0.84.0: readable fields, in the request's language.
      eventType: action === 'CREATE' ? 'StudentCreated' : 'StudentStatusChanged',
      language: 'en',
      actionLabel: action === 'CREATE' ? 'Created' : 'Status changed',
      moduleLabel: 'Students',
      entityTypeLabel: 'Student',
      description:
        action === 'CREATE'
          ? `Ahmed Ali Hassan created the student ${name}.`
          : `Ahmed Ali Hassan changed the status of the student ${name}.`,
      beforeDetails: null,
      afterDetails: [
        { field: 'fullName', label: 'Full name', value: name, displayValue: name },
        { field: 'status', label: 'Status', value: 'ACTIVE', displayValue: 'Active' },
      ],
    });
    const records = [
      record(
        'a1b2c3d4-0001-4e5f-8a9b-000000000001',
        'CREATE',
        'Omar Abdelrahman Mohamed Abdelaziz',
        5,
      ),
      record(
        'a1b2c3d4-0002-4e5f-8a9b-000000000002',
        'STATUS_CHANGE',
        'Hoda Samia Hassan Ibrahim',
        900,
      ),
    ];

    const answers: Record<string, { status?: number; data: unknown; meta?: unknown }> = {
      'POST /auth/login': { data: session },
      'POST /auth/refresh': { data: session },
      [`GET /schools/${SCHOOL.id}/dashboard`]: {
        data: {
          schoolId: SCHOOL.id,
          school: { id: SCHOOL.id, code: 'SC-000001', name: SCHOOL.name, status: 'ACTIVE' },
          date: '2026-12-02',
          timeZone: 'Africa/Cairo',
          generatedAt: '2026-12-02T08:00:00.000Z',
          statistics: {
            activeStudents: 0,
            activeTeachers: 0,
            activeGroups: 0,
            groupsWithOpenSession: 0,
          },
          teacherAttendance: DAY,
          studentAttendance: DAY,
        },
      },
      'POST /excel-imports/previews': { status: 201, data: preview() },
      [`GET /excel-imports/previews/${PREVIEW_ID}`]: { data: preview() },
      [`POST /excel-imports/previews/${PREVIEW_ID}/confirm`]: { data: preview() },
      [`GET /excel-imports/previews/${BLOCKED_ID}`]: { data: blocked },
      'GET /audit-logs': {
        data: records,
        meta: { page: 1, pageSize: 20, total: 2, totalPages: 1 },
      },
      [`GET /audit-logs/${records[0]?.id ?? ''}`]: { data: records[0] },
      [`GET /teachers/schools/${SCHOOL.id}`]: {
        data: [],
        meta: { page: 1, pageSize: 100, total: 0, totalPages: 0 },
      },
      [`GET /subscriptions/schools/${SCHOOL.id}/collectors`]: {
        data: [],
        meta: { page: 1, pageSize: 100, total: 0, totalPages: 0 },
      },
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

async function openFromSidebar(page: Page, name: string) {
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) await menuButton.click();
  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .last()
    .getByRole('link', { name })
    .click();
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

test('a workbook is uploaded, previewed and imported only when confirmed', async ({ page }) => {
  await signInAsSchoolManager(page);
  await openFromSidebar(page, 'Import from Excel');
  await expect(page.getByRole('heading', { level: 1, name: 'Import from Excel' })).toBeVisible();

  await page.getByLabel(/Choose a \.xlsx file/).setInputFiles({
    name: 'students-december.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('PK\u0003\u0004 e2e workbook'),
  });
  const upload = page.waitForRequest((request) =>
    request.url().includes('/excel-imports/previews?schoolId='),
  );
  await page.getByRole('button', { name: 'Upload and preview' }).click();
  expect(new URL((await upload).url()).searchParams.get('schoolId')).toBe(SCHOOL.id);

  await expect(page).toHaveURL(new RegExp(`/school/import/${PREVIEW_ID}$`));
  await expect(page.getByText('Ready to import')).toBeVisible();
  await expect(page.getByText('Omar Abdelrahman Mohamed Abdelaziz').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Import', exact: true }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('or nothing is');
  await dialog.getByRole('button', { name: 'Import now' }).click();

  await expect(
    page.getByText('The system imported the file into your school. Here is what it wrote.'),
  ).toBeVisible();
  await expect(page.getByText('Students placed in groups')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import', exact: true })).toHaveCount(0);
});

test('a preview with errors says why and cannot be confirmed', async ({ page }) => {
  await signInAsSchoolManager(page);
  await page.goto(`/school/import/${BLOCKED_ID}`);
  await expect(page.getByText('1 error or conflict blocks the import')).toBeVisible();
  await expect(page.getByText(/must have 14 digits/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Import', exact: true })).toHaveCount(0);
});

test('the activity log opens an entry', async ({ page }) => {
  await signInAsSchoolManager(page);
  await openFromSidebar(page, 'Activity log');
  const request = page.waitForRequest((candidate) => candidate.url().includes('/audit-logs?'));
  await expect(page.getByRole('heading', { level: 1, name: 'Activity log' })).toBeVisible();
  expect(new URL((await request).url()).searchParams.get('filter[schoolId]')).toBe(SCHOOL.id);

  await page.getByRole('link', { name: /Omar Abdelrahman Mohamed Abdelaziz/ }).click();
  const details = page.getByRole('dialog', { name: 'Activity details' });
  await expect(details.getByRole('table', { name: 'Recorded values' })).toContainText('Active');
  await expectNoHorizontalOverflow(page);
  await details.getByRole('button', { name: 'Technical details' }).click();
  await expect(details).toContainText('10.0.0.7');
  await expectNoHorizontalOverflow(page);
});

test('the import and activity pages fit every screen, in both directions', async ({ page }) => {
  await signInAsSchoolManager(page);
  const paths = [
    '/school/import',
    `/school/import/${PREVIEW_ID}`,
    `/school/import/${BLOCKED_ID}`,
    '/school/activity',
  ];
  for (const direction of ['ltr', 'rtl'] as const) {
    if (direction === 'rtl') await switchToArabic(page);
    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      await expectNoHorizontalOverflow(page);
    }
  }
});
