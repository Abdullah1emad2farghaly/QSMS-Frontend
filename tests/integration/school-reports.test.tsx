import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';
import { useThemeStore } from '@/stores/theme.store';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, mockApi, ok, type FakeRequest, type FakeResponse } from '../setup/fake-api';
import { group, SURAHS } from '../setup/group-fixtures';
import {
  page,
  parent,
  PEOPLE_BASE,
  SCHOOL_1,
  SCHOOL_2,
  schoolManagerTokens,
  student,
  teacher,
} from '../setup/people-fixtures';
import {
  attendanceReport,
  EMPTY_PAYMENT,
  evaluationReport,
  fulfilmentReport,
  groupReport,
  parentReport,
  parentsListReport,
  paymentReport,
  studentReport,
  studentSessionsData,
  studentSessionsReport,
  teacherReportPage,
} from '../setup/school-report-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * School Manager, phase 7: reports of the ACTIVE school. The API's scope for
 * this role is every school the manager runs, so `schoolId` is always sent
 * where the API takes it, and the teacher and parent reports (which take no
 * `schoolId`) are read whole and kept to the active school.
 */

type User = ReturnType<typeof userEvent.setup>;

const LEARNING = {
  'GET /reports/attendance': attendanceReport(),
  'GET /reports/memorization': fulfilmentReport('MEMORIZATION'),
  'GET /reports/revision': fulfilmentReport('REVISION'),
  'GET /reports/evaluation': evaluationReport(),
  'GET /reports/payment': paymentReport(),
};

const BASE: Record<string, FakeResponse | ((request: FakeRequest) => FakeResponse)> = {
  ...PEOPLE_BASE,
  'POST /auth/refresh': ok(schoolManagerTokens()),
  ...LEARNING,
  'GET /groups/schools/school-1': page([
    group(),
    group({ id: 'group-2', name: 'Al Noor Circle', status: 'ARCHIVED' }),
  ]),
  'GET /students/schools/school-1': page([
    student(),
    student({ id: 'student-2', fullName: 'Hoda Samia Hassan', status: 'ARCHIVED' }),
  ]),
  'GET /teachers/schools/school-1': page([teacher()]),
  'GET /parents/schools/school-1': page([parent()]),
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const paramsOf = (calls: FakeRequest[], key: string) =>
  calls.filter((call) => `${call.method} ${call.path}` === key).map((call) => call.params);
const reportCalls = (calls: FakeRequest[]) =>
  calls.filter((call) => call.path.startsWith('/reports'));

async function choose(user: User, label: RegExp, option: RegExp) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('reports overview', () => {
  it("loads the school's five reports for this month, always narrowed to the active school", async () => {
    storeSession();
    const api = mockApi(BASE);
    renderApp('/school/reports');

    expect(await screen.findByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    await waitFor(() => expect(paramsOf(api.calls, 'GET /reports/payment')).toHaveLength(1));
    for (const kind of ['attendance', 'payment']) {
      expect(paramsOf(api.calls, `GET /reports/${kind}`)[0]).toEqual({
        period: 'THIS_MONTH',
        schoolId: 'school-1',
      });
    }
    for (const kind of ['memorization', 'revision', 'evaluation']) {
      await waitFor(() =>
        expect(paramsOf(api.calls, `GET /reports/${kind}`)[0]).toEqual({
          period: 'THIS_MONTH',
          schoolId: 'school-1',
          page: '1',
          pageSize: '20',
        }),
      );
    }
    // Never another school, never the organization manager's area filter.
    expect(
      reportCalls(api.calls).some(
        (call) => 'administrativeUnitId' in (call.params as Record<string, string>),
      ),
    ).toBe(false);

    const attendance = await screen.findByRole('region', { name: 'Attendance' });
    expect(attendance).toHaveTextContent(/Present\s*33/);
    expect(attendance).toHaveTextContent(/Absent\s*7/);
    expect(
      within(attendance).getByRole('link', { name: 'Open the Attendance report' }),
    ).toHaveAttribute('href', '/school/reports/attendance');
    // The totals of a paged report cover every row (90 + 20 + 10), not the page.
    expect(await screen.findByRole('region', { name: 'Memorization' })).toHaveTextContent(
      /Matched the assignment\s*90/,
    );
    expect(screen.getByRole('region', { name: 'Subscriptions' })).toHaveTextContent(
      '80 subscriptions · 44 payments recorded · 2 reversed',
    );
    // No amount exists in the API, and none is shown.
    expect(document.body.textContent).not.toMatch(/EGP|\$|£|amount|balance/i);
  });

  it('keeps the period in the address and in every link to another report', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(BASE);
    const router = renderApp('/school/reports');

    await screen.findByRole('region', { name: 'Attendance' });
    await user.click(screen.getByRole('button', { name: 'Last month' }));
    await waitFor(() => expect(router.state.location.search).toBe('?period=LAST_MONTH'));
    await waitFor(() =>
      expect(paramsOf(api.calls, 'GET /reports/attendance').at(-1)).toEqual({
        period: 'LAST_MONTH',
        schoolId: 'school-1',
      }),
    );
    expect(screen.getByRole('button', { name: 'Last month' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('link', { name: 'Open the Subscriptions report' })).toHaveAttribute(
      'href',
      '/school/reports/payment?period=LAST_MONTH',
    );
  });

  it('asks for both custom dates, refuses an end before the start, then sends them', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(BASE);
    renderApp('/school/reports/payment');

    await screen.findByRole('heading', { level: 1, name: 'Subscriptions and payments' });
    await waitFor(() => expect(paramsOf(api.calls, 'GET /reports/payment')).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: 'Custom dates' }));
    expect(
      await screen.findByText('Choose both dates of the period to see the report.'),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-20' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-10' } });
    expect(
      await screen.findByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument();
    expect(paramsOf(api.calls, 'GET /reports/payment')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-30' } });
    await waitFor(() =>
      expect(paramsOf(api.calls, 'GET /reports/payment').at(-1)).toEqual({
        period: 'CUSTOM',
        startDate: '2026-11-20',
        endDate: '2026-11-30',
        schoolId: 'school-1',
      }),
    );
  });

  it('opens the report of one group, student, teacher or parent', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({ ...BASE, 'GET /reports/student': studentReport() });
    const router = renderApp('/school/reports');

    await choose(user, /^Student/, /Hoda Samia Hassan/);
    await waitFor(() =>
      expect(router.state.location.pathname + router.state.location.search).toBe(
        '/school/reports/student?studentId=student-2',
      ),
    );
  });
});

describe('school-wide reports', () => {
  it('attendance: narrows to one group through the API and links each person and group', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(BASE);
    const router = renderApp('/school/reports/attendance');

    const table = await screen.findByRole('table', { name: 'By person and group' });
    const omar = within(table).getByRole('link', { name: 'Omar Ahmed Mohamed' });
    expect(omar).toHaveAttribute('href', '/school/reports/student?studentId=student-1');
    expect(within(table).getByRole('link', { name: 'Hassan Ali Mahmoud' })).toHaveAttribute(
      'href',
      '/school/reports/teacher?teacherId=teacher-1',
    );
    expect(within(table).getAllByRole('link', { name: 'Al Fajr Circle' })[0]).toHaveAttribute(
      'href',
      '/school/reports/group?groupId=group-1',
    );
    // Every row is of the active school: no school column.
    expect(within(table).queryByRole('columnheader', { name: 'School' })).toBeNull();
    // The per-group chart sums the student rows of the complete report (33 present, 7 absent).
    expect(
      screen.getByRole('img', { name: /Al Fajr Circle: Present 33, Absent 7/ }),
    ).toBeInTheDocument();

    await choose(user, /^Group/, /Al Noor Circle/);
    await waitFor(() => expect(router.state.location.search).toBe('?group=group-2'));
    await waitFor(() =>
      expect(paramsOf(api.calls, 'GET /reports/attendance').at(-1)).toEqual({
        period: 'THIS_MONTH',
        schoolId: 'school-1',
        groupId: 'group-2',
      }),
    );
  });

  it('memorization: pages through the API while the totals stay those of every row', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/memorization': (request) =>
        (request.params as Record<string, string>).page === '2'
          ? fulfilmentReport('MEMORIZATION', 2, 25, 'Hoda Samia Hassan')
          : fulfilmentReport('MEMORIZATION', 1, 25),
    });
    const router = renderApp('/school/reports/memorization');

    expect(await screen.findByLabelText('Totals')).toHaveTextContent(/Records\s*120/);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('link', { name: 'Hoda Samia Hassan' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    expect(paramsOf(api.calls, 'GET /reports/memorization').at(-1)).toMatchObject({
      page: '2',
      schoolId: 'school-1',
    });
    expect(screen.getByLabelText('Totals')).toHaveTextContent(/Records\s*120/);
  });

  it('evaluation: an average the API does not have is "No scores", never 0', async () => {
    storeSession();
    mockApi(BASE);
    renderApp('/school/reports/evaluation');

    const averages = await screen.findByRole('region', { name: 'Average per category' });
    expect(averages).toHaveTextContent(/Performance[\s\S]*No scores/);
    expect(averages).not.toHaveTextContent(/Performance\s*0\.00/);
  });

  it('payment: every billing month the API returned, with its counts and no amount', async () => {
    storeSession();
    const api = mockApi(BASE);
    renderApp('/school/reports/payment');

    const table = await screen.findByRole('table', { name: 'By billing month' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('November 2026');
    expect(rows[1]).toHaveTextContent('December 2026');
    expect(
      screen.getByRole('img', { name: /November 2026, Paid 30, Unpaid 8, Waived 2/ }),
    ).toBeInTheDocument();
    expect(paramsOf(api.calls, 'GET /reports/payment')[0]).toEqual({
      period: 'THIS_MONTH',
      schoolId: 'school-1',
    });
  });

  it('shows a real empty report as zeros with an explanation, not as an error', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/payment': EMPTY_PAYMENT });
    renderApp('/school/reports/payment');

    expect(await screen.findByLabelText('Totals')).toHaveTextContent(/Subscriptions\s*0/);
    expect(screen.getAllByText('No subscriptions in this period.').length).toBeGreaterThan(0);
    expect(screen.queryByRole('img', { name: /Paid/ })).toBeNull();
  });

  it.each([
    ['REPORT_SCOPE_FORBIDDEN', 'is not in the schools you manage'],
    ['REPORT_NOT_ALLOWED', 'Reports are not available for your current role or school'],
  ])('explains %s and shows no figures', async (code, message) => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/attendance': apiError(403, code) });
    renderApp('/school/reports/attendance');

    expect(await screen.findByText('The report could not be produced.')).toBeInTheDocument();
    expect(screen.getByText(new RegExp(message))).toBeInTheDocument();
    expect(screen.queryByLabelText('Totals')).not.toBeInTheDocument();
  });
});

describe('one group, student, teacher or parent', () => {
  it('group: the roster opens each student report, the totals cover the whole roster', async () => {
    storeSession();
    const api = mockApi({ ...BASE, 'GET /reports/group': groupReport() });
    renderApp('/school/reports/group?groupId=group-1');

    expect(await screen.findByLabelText('Totals')).toHaveTextContent(/Students\s*25/);
    expect(screen.getByRole('link', { name: 'Omar Ahmed Mohamed' })).toHaveAttribute(
      'href',
      '/school/reports/student?studentId=student-1',
    );
    expect(screen.getByRole('link', { name: /Open the group/ })).toHaveAttribute(
      'href',
      '/school/groups/group-1',
    );
    expect(paramsOf(api.calls, 'GET /reports/group')[0]).toEqual({
      period: 'THIS_MONTH',
      groupId: 'group-1',
      page: '1',
      pageSize: '20',
    });
  });

  it('student: chosen from every student of the school, with links back up to the group', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, 'GET /reports/student': studentReport() });
    const router = renderApp('/school/reports/student');

    expect(await screen.findByText('Choose a student to see their report.')).toBeInTheDocument();
    expect(paramsOf(api.calls, 'GET /reports/student')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();

    // Archived students keep their report: every status is listed.
    await choose(user, /^Student/, /Omar Ahmed Mohamed/);
    await waitFor(() => expect(router.state.location.search).toBe('?studentId=student-1'));
    expect(await screen.findByRole('region', { name: 'Omar Ahmed Mohamed' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Al Fajr Circle' })[0]).toHaveAttribute(
      'href',
      '/school/reports/group?groupId=group-1',
    );
    expect(paramsOf(api.calls, 'GET /students/schools/school-1')[0]).toMatchObject({
      sort: 'fullName',
    });
    expect(paramsOf(api.calls, 'GET /students/schools/school-1')[0]).not.toHaveProperty([
      'filter[status]',
    ]);
    expect(screen.getByRole('button', { name: 'CSV' })).toBeEnabled();
  });

  it.each([
    [
      'student',
      '/school/reports/student?studentId=student-9',
      { 'GET /reports/student': studentReport('school-2') },
    ],
    [
      'group',
      '/school/reports/group?groupId=group-9',
      { 'GET /reports/group': groupReport('school-2') },
    ],
  ])(
    '%s of another school the manager runs: nothing of it is shown or exported',
    async (_kind, path, answers) => {
      storeSession();
      mockApi({ ...BASE, ...answers });
      renderApp(path);

      expect(
        await screen.findByText(
          'This report is not about your current school. Switch to its school to see it.',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByLabelText('Totals')).not.toBeInTheDocument();
      expect(screen.queryByText('Karim Adel Fathy')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Excel' })).toBeDisabled();
    },
  );

  it('teacher: reads every page and keeps only the groups of the active school', async () => {
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/teacher': (request) =>
        teacherReportPage(Number((request.params as Record<string, string>).page), 2, {
          elsewhere: true,
        }),
    });
    renderApp('/school/reports/teacher?teacherId=teacher-1');

    const table = await screen.findByRole('table', { name: 'Groups taught' });
    expect(within(table).getByRole('link', { name: 'Al Fajr Circle' })).toBeInTheDocument();
    expect(within(table).queryByText('Al Huda Circle')).toBeNull();
    expect(screen.getByText(/also taught at another school you manage/)).toBeInTheDocument();
    expect(paramsOf(api.calls, 'GET /reports/teacher').map((params) => params)).toEqual([
      { period: 'THIS_MONTH', teacherId: 'teacher-1', page: '1', pageSize: '100' },
      { period: 'THIS_MONTH', teacherId: 'teacher-1', page: '2', pageSize: '100' },
    ]);
    // The file would include the other school: it is not offered, and says why.
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
    expect(
      screen.getByText('Not available: the file would include another school you manage.'),
    ).toBeInTheDocument();
  });

  it('parent: keeps only the children at the active school', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/parent': parentReport({ elsewhere: true }) });
    renderApp('/school/reports/parent?parentId=parent-1');

    expect(await screen.findByRole('article', { name: 'Omar Ahmed Mohamed' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Karim Adel Fathy' })).toBeNull();
    expect(screen.queryByText('Karim Adel Fathy')).toBeNull();
    expect(screen.getByText(/also has children at another school you manage/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Excel' })).toBeDisabled();
  });

  it('parents: the list of the active school opens each parent and child', async () => {
    storeSession();
    const api = mockApi({ ...BASE, 'GET /reports/parents': parentsListReport() });
    renderApp('/school/reports/parents');

    const table = await screen.findByRole('table', { name: 'Parents' });
    expect(within(table).getByRole('link', { name: 'Ahmed Mohamed Ali' })).toHaveAttribute(
      'href',
      '/school/reports/parent?parentId=parent-1',
    );
    expect(within(table).getByRole('link', { name: 'Omar Ahmed Mohamed' })).toHaveAttribute(
      'href',
      '/school/reports/student?studentId=student-1',
    );
    // No period for this report: the links as they are now.
    expect(paramsOf(api.calls, 'GET /reports/parents')[0]).toEqual({
      schoolId: 'school-1',
      page: '1',
      pageSize: '20',
    });
    expect(screen.queryByRole('button', { name: 'Last month' })).toBeNull();
  });
});

describe('a student, session by session (0.91.0)', () => {
  const SESSIONS = { ...BASE, 'GET /quran/surahs': SURAHS };

  it('opens from the student report for the same student and period', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...SESSIONS,
      'GET /reports/student': studentReport(),
      'GET /reports/student/sessions': studentSessionsReport(),
    });
    const router = renderApp('/school/reports/student?studentId=student-1&period=LAST_MONTH');

    await screen.findByRole('region', { name: 'Omar Ahmed Mohamed' });
    await user.click(screen.getByRole('link', { name: 'Session by session' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'A student, session by session' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/school/reports/student-sessions');
    expect(new URLSearchParams(router.state.location.search).get('studentId')).toBe('student-1');
    expect(await screen.findByText('3 sessions')).toBeInTheDocument();
    expect(paramsOf(api.calls, 'GET /reports/student/sessions')).toEqual([
      expect.objectContaining({
        period: 'LAST_MONTH',
        studentId: 'student-1',
        page: '1',
        pageSize: '20',
      }),
    ]);
  });

  it('shows each session as the API sent it, oldest first, with nothing added up', async () => {
    storeSession();
    mockApi({ ...SESSIONS, 'GET /reports/student/sessions': studentSessionsReport() });
    renderApp('/school/reports/student-sessions?studentId=student-1');

    const sessions = await screen.findAllByRole('article');
    expect(sessions).toHaveLength(3);
    const [first, absent, live] = sessions as [HTMLElement, HTMLElement, HTMLElement];
    expect(first).toHaveAccessibleName('Saturday, December 5, 2026');
    expect(first).toHaveTextContent('Al Fajr Circle');
    expect(first).toHaveTextContent('Mahmoud Ali Hassan');
    expect(within(first).getByText('Present')).toBeInTheDocument();
    expect(within(first).getAllByText('النبأ 1 – 5')).toHaveLength(2);
    expect(within(first).getByText('Matches the assignment')).toBeInTheDocument();
    expect(within(first).getByText('Different from the assignment')).toBeInTheDocument();
    expect(first).toHaveTextContent(/Revision\s*7\.5\s*\/\s*10/);
    // A category the student did not have is left out, never shown as 0.
    expect(first).not.toHaveTextContent('Performance');
    expect(first).toHaveTextContent('Review the end of Al-Mulk');

    expect(absent).toHaveAccessibleName('Monday, December 7, 2026');
    expect(within(absent).getByText('Absent')).toBeInTheDocument();
    expect(absent).toHaveTextContent('Nothing was recorded');
    expect(absent).toHaveTextContent('Not evaluated in this session');

    expect(within(live).getByText('In progress')).toBeInTheDocument();
    expect(screen.queryByLabelText('Totals')).not.toBeInTheDocument();
  });

  it('pages through the sessions with the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...SESSIONS,
      'GET /reports/student/sessions': studentSessionsReport('school-1', 45),
    });
    const router = renderApp('/school/reports/student-sessions?studentId=student-1');

    expect(await screen.findByText('45 sessions')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await waitFor(() =>
      expect(paramsOf(api.calls, 'GET /reports/student/sessions').at(-1)).toMatchObject({
        page: '2',
        studentId: 'student-1',
      }),
    );
    expect(new URLSearchParams(router.state.location.search).get('page')).toBe('2');
  });

  it('explains a period with no session instead of showing an empty list', async () => {
    storeSession();
    mockApi({
      ...SESSIONS,
      'GET /reports/student/sessions': ok(
        { ...studentSessionsData(), rows: [] },
        { page: 1, pageSize: 20, total: 0, totalPages: 0 },
      ),
    });
    renderApp('/school/reports/student-sessions?studentId=student-1');
    expect(
      await screen.findByText('No session of the student’s groups in this period.'),
    ).toBeInTheDocument();
  });

  it('asks for a student before reading anything', async () => {
    storeSession();
    const api = mockApi({ ...SESSIONS, 'GET /reports/student/sessions': studentSessionsReport() });
    renderApp('/school/reports/student-sessions');
    expect(await screen.findByText('Choose a student to see their report.')).toBeInTheDocument();
    expect(paramsOf(api.calls, 'GET /reports/student/sessions')).toHaveLength(0);
  });

  it('keeps a student of another school the manager runs out', async () => {
    storeSession();
    mockApi({ ...SESSIONS, 'GET /reports/student/sessions': studentSessionsReport('school-2') });
    renderApp('/school/reports/student-sessions?studentId=student-9');

    expect(
      await screen.findByText(
        'This report is not about your current school. Switch to its school to see it.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
  });
});

describe('exports', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:report');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['CSV', 'csv'],
    ['Excel', 'xlsx'],
  ])(
    'downloads the %s file of the report on screen, complete and of this school',
    async (button, format) => {
      const user = userEvent.setup();
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => undefined);
      storeSession();
      const api = mockApi({
        ...BASE,
        [`GET /reports/memorization/${format}`]: {
          status: 200,
          body: new Blob(['a,b'], { type: 'text/csv' }),
          headers: { 'content-disposition': `attachment; filename="memorization.${format}"` },
        },
      });
      renderApp('/school/reports/memorization?page=2&group=group-1');

      await screen.findByLabelText('Totals');
      await user.click(screen.getByRole('button', { name: button }));
      await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
      // The same filters, no page: the file is the complete report.
      expect(paramsOf(api.calls, `GET /reports/memorization/${format}`)).toEqual([
        { period: 'THIS_MONTH', schoolId: 'school-1', groupId: 'group-1' },
      ]);
      expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe(`memorization.${format}`);
    },
  );

  it('downloads every session of the student, not only the page on screen', async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /quran/surahs': SURAHS,
      'GET /reports/student/sessions': studentSessionsReport('school-1', 45),
      'GET /reports/student/sessions/xlsx': {
        status: 200,
        body: new Blob(['a,b']),
        headers: { 'content-disposition': 'attachment; filename="student-sessions.xlsx"' },
      },
    });
    renderApp('/school/reports/student-sessions?studentId=student-1&page=2');

    await screen.findByText('45 sessions');
    await user.click(screen.getByRole('button', { name: 'Excel' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    const [params] = paramsOf(api.calls, 'GET /reports/student/sessions/xlsx');
    expect(params).toMatchObject({ period: 'THIS_MONTH', studentId: 'student-1' });
    expect(params).not.toHaveProperty('page');
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('student-sessions.xlsx');
  });

  it('exports a teacher report when it holds only this school', async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/teacher': teacherReportPage(1, 1),
      'GET /reports/teacher/csv': { status: 200, body: new Blob(['x'], { type: 'text/csv' }) },
    });
    renderApp('/school/reports/teacher?teacherId=teacher-1');

    await screen.findByRole('table', { name: 'Groups taught' });
    expect(screen.queryByText(/another school you manage/)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'CSV' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(paramsOf(api.calls, 'GET /reports/teacher/csv')).toEqual([
      { period: 'THIS_MONTH', teacherId: 'teacher-1' },
    ]);
  });
});

describe('scope, access, language and theme', () => {
  it('switching school reloads the reports for the new school, never showing the previous one', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'POST /auth/refresh': ok(schoolManagerTokens([SCHOOL_1, SCHOOL_2])),
      'GET /reports/attendance': (request) =>
        (request.params as Record<string, string>).schoolId === 'school-2'
          ? attendanceReport('Al Huda Circle')
          : attendanceReport(),
      'GET /schools/school-2/dashboard': apiError(500, 'INTERNAL_ERROR'),
      'POST /auth/switch-entity': ok({
        roles: ['SCHOOL_MANAGER'],
        activeRole: 'SCHOOL_MANAGER',
        schoolId: 'school-2',
        entityKind: 'SCHOOL',
        activeEntity: SCHOOL_2,
        availableEntities: [SCHOOL_1, SCHOOL_2],
        autoSelected: false,
        selectionRequired: false,
      }),
    });
    const router = renderApp('/school/reports/attendance');
    expect((await screen.findAllByRole('link', { name: 'Al Fajr Circle' })).length).toBeGreaterThan(
      0,
    );

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: /Al Huda School/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/school'));

    await router.navigate('/school/reports/attendance');
    expect((await screen.findAllByRole('link', { name: 'Al Huda Circle' })).length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByRole('link', { name: 'Al Fajr Circle' })).toBeNull();
    expect(paramsOf(api.calls, 'GET /reports/attendance').at(-1)).toMatchObject({
      schoolId: 'school-2',
    });
  });

  it('keeps another active role out of the school reports, with no report request', async () => {
    const org = entity('ORGANIZATION', 'org-1', null, 'Al Furqan Foundation');
    const session = {
      roles: ['ORGANIZATION_MANAGER'],
      activeRole: 'ORGANIZATION_MANAGER',
      entityKind: 'ORGANIZATION' as const,
      availableEntities: [org],
      activeEntity: org,
    };
    storeSession(session);
    const api = mockApi({ ...PEOPLE_BASE, 'POST /auth/refresh': ok(tokens(session)) });
    renderApp('/school/reports/attendance');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(reportCalls(api.calls)).toHaveLength(0);
  });

  it("links a group's page to its report", async () => {
    storeSession();
    mockApi({
      ...BASE,
      'GET /groups/group-1': ok(group()),
      'GET /groups/group-1/students': page([]),
    });
    renderApp('/school/groups/group-1');

    expect(await screen.findByRole('link', { name: 'View report' })).toHaveAttribute(
      'href',
      '/school/reports/group?groupId=group-1',
    );
  });

  it('reads in Arabic, right to left, in the dark theme', async () => {
    await changeLanguage('ar');
    useThemeStore.getState().setPreference('dark');
    try {
      storeSession();
      mockApi(BASE);
      renderApp('/school/reports');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'التقارير' }),
      ).toBeInTheDocument();
      expect(document.documentElement).toHaveAttribute('dir', 'rtl');
      expect(document.documentElement).toHaveClass('dark');
      expect(screen.getByRole('button', { name: 'الشهر الماضي' })).toBeInTheDocument();
      expect(await screen.findByRole('region', { name: 'الحضور' })).toBeInTheDocument();
    } finally {
      useThemeStore.getState().setPreference('system');
    }
  });
});
