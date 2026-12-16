import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import { changeLanguage } from '@/lib/i18n';

import { storeSession } from '../setup/auth-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import { parentChildApi, parentTokens } from '../setup/parent-fixtures';
import { SURAHS } from '../setup/group-fixtures';
import {
  PERIOD,
  pageMeta,
  studentReportData,
  studentSessionsData,
  studentSessionsReport,
} from '../setup/school-report-fixtures';
import { renderWithProviders } from '../setup/test-utils';

/*
 * Parent, phase 7: the Parent's own report (`GET /reports/parent`, no
 * `parentId`) and a child's report (`GET /reports/student`), with their files.
 * A Parent never receives the subscriptions section.
 */

/** Omar's STUDENT report as a Parent receives it (no subscriptions). */
function childReportData() {
  const { sections, ...rest } = studentReportData('school-1');
  const { subscriptions: _subscriptions, ...parentSections } = sections;
  return { ...rest, sections: parentSections };
}

const PARENT_REPORT = ok(
  {
    type: 'PARENT',
    period: PERIOD,
    generatedAt: '2026-12-02T10:00:00.000Z',
    parent: {
      id: 'parent-1',
      name: 'Ahmed Mohamed Ali',
      children: [{ id: 'student-1', name: 'Omar Ahmed Mohamed' }],
    },
    childReports: [childReportData()],
  },
  pageMeta(1),
);

function reportsApi(overrides: Parameters<typeof parentChildApi>[0] = {}) {
  return {
    ...parentChildApi({
      'GET /reports/parent': PARENT_REPORT,
      'GET /reports/student': ok(childReportData(), pageMeta(1)),
      'GET /reports/student/sessions': studentSessionsReport(),
      'GET /quran/surahs': SURAHS,
      ...overrides,
    }),
    'POST /auth/refresh': ok(parentTokens()),
  };
}

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

describe("the Parent's report", () => {
  it('opens from the sidebar with every child for this month, without subscriptions', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(reportsApi());
    const router = renderApp('/parent');

    const nav = await screen.findByRole('navigation', { name: 'Main navigation' });
    await user.click(within(nav).getByRole('link', { name: 'Reports' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/parent/reports');

    const child = await screen.findByRole('article', { name: 'Omar Ahmed Mohamed' });
    expect(child).toHaveTextContent('Al Noor School');
    expect(child).toHaveTextContent('Counted from');
    expect(within(child).getAllByText('Al Fajr Circle').length).toBeGreaterThan(0);
    expect(screen.queryByText('Subscriptions')).not.toBeInTheDocument();
    expect(screen.getByText(/^Covers /)).toBeInTheDocument();

    const children = screen.getByRole('list', { name: 'Children in this report' });
    expect(within(children).getByRole('link', { name: 'Omar Ahmed Mohamed' })).toHaveAttribute(
      'href',
      '/parent/reports/children/student-1',
    );
    expect(screen.getByRole('button', { name: 'CSV' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Excel' })).toBeEnabled();

    // The Parent's own report: no parentId, the period, the page of children.
    expect(api.callsTo('GET /reports/parent').map((call) => call.params)).toEqual([
      { period: 'THIS_MONTH', page: '1', pageSize: '20' },
    ]);
  });

  it('follows the chosen period, and asks for both dates of a custom one before reading', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(reportsApi());
    const router = renderApp('/parent/reports');

    await screen.findByRole('article', { name: 'Omar Ahmed Mohamed' });
    await user.click(screen.getByRole('button', { name: 'Last month' }));
    await waitFor(() =>
      expect(api.callsTo('GET /reports/parent').at(-1)?.params).toMatchObject({
        period: 'LAST_MONTH',
      }),
    );
    expect(router.state.location.search).toBe('?period=LAST_MONTH');

    const calls = api.callsTo('GET /reports/parent').length;
    await user.click(screen.getByRole('button', { name: 'Custom dates' }));
    expect(
      await screen.findByText('Choose both dates of the period to see the report.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
    expect(api.callsTo('GET /reports/parent')).toHaveLength(calls);
  });

  it('shows a report that could not be produced as a failure, with a retry', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(
      reportsApi({ 'GET /reports/parent': [apiError(500, 'INTERNAL_ERROR'), PARENT_REPORT] }),
    );
    renderApp('/parent/reports');

    expect(await screen.findByText('The report could not be produced.')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('article', { name: 'Omar Ahmed Mohamed' })).toBeInTheDocument();
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(reportsApi());
    renderApp('/parent/reports');

    expect(await screen.findByRole('heading', { level: 1, name: 'التقارير' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
  });
});

describe("a child's report", () => {
  it('opens from the child page and keeps the period from the Parent report', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(reportsApi());
    const router = renderApp('/parent/children/student-1');

    await user.click(await screen.findByRole('link', { name: 'View report' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Child report' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/parent/reports/children/student-1');
    expect(await screen.findByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(screen.getByText('Al Noor School')).toBeInTheDocument();
    expect(screen.queryByText('Subscriptions')).not.toBeInTheDocument();
    expect(api.callsTo('GET /reports/student').map((call) => call.params)).toEqual([
      { period: 'THIS_MONTH', studentId: 'student-1', page: '1', pageSize: '20' },
    ]);
  });

  it('opens for the same period and goes back to the Parent report with it', async () => {
    storeSession();
    const api = mockApi(reportsApi());
    renderApp('/parent/reports/children/student-1?period=CUSTOM&from=2026-11-01&to=2026-11-30');

    expect(await screen.findByText('Omar Ahmed Mohamed')).toBeInTheDocument();
    expect(api.callsTo('GET /reports/student')[0]?.params).toEqual({
      period: 'CUSTOM',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      studentId: 'student-1',
      page: '1',
      pageSize: '20',
    });
    expect(screen.getByRole('link', { name: 'Back to your report' })).toHaveAttribute(
      'href',
      '/parent/reports?period=CUSTOM&from=2026-11-01&to=2026-11-30',
    );
  });

  it('shows a refused student as a failure, never as an empty report', async () => {
    storeSession();
    mockApi(reportsApi({ 'GET /reports/student': apiError(403, 'REPORT_SCOPE_FORBIDDEN') }));
    renderApp('/parent/reports/children/student-9');

    expect(await screen.findByText('The report could not be produced.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
  });
});

describe("a child's sessions (0.91.0)", () => {
  it('opens from the child report for the same period, and links back to it', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(reportsApi());
    const router = renderApp('/parent/reports/children/student-1?period=LAST_MONTH');

    await screen.findByText('Omar Ahmed Mohamed');
    await user.click(screen.getByRole('link', { name: 'Session by session' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Session by session' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/parent/reports/children/student-1/sessions');
    expect(router.state.location.search).toBe('?period=LAST_MONTH');
    expect(api.callsTo('GET /reports/student/sessions').map((call) => call.params)).toEqual([
      { period: 'LAST_MONTH', studentId: 'student-1', page: '1', pageSize: '20' },
    ]);

    const sessions = await screen.findAllByRole('article');
    expect(sessions).toHaveLength(3);
    expect(sessions[0]).toHaveTextContent('Matches the assignment');
    expect(sessions[0]).toHaveTextContent('Review the end of Al-Mulk');
    expect(within(sessions[1] as HTMLElement).getByText('Absent')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Summary report' })).toHaveAttribute(
      'href',
      '/parent/reports/children/student-1?period=LAST_MONTH',
    );
  });

  it('opens for each child from the Parent report', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi(reportsApi());
    const router = renderApp('/parent/reports');

    const child = await screen.findByRole('article', { name: 'Omar Ahmed Mohamed' });
    await user.click(within(child).getByRole('link', { name: 'Session by session' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/parent/reports/children/student-1/sessions'),
    );
  });

  it('says so when the child joined after the period', async () => {
    storeSession();
    mockApi(
      reportsApi({
        'GET /reports/student/sessions': ok(
          { ...studentSessionsData(), effectiveStartDate: null, rows: [] },
          { page: 1, pageSize: 20, total: 0, totalPages: 0 },
        ),
      }),
    );
    renderApp('/parent/reports/children/student-1/sessions?period=LAST_MONTH');

    expect(
      await screen.findByText('The student joined after this period: there is nothing to report.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('shows a refused student as a failure', async () => {
    storeSession();
    mockApi(
      reportsApi({
        'GET /reports/student/sessions': apiError(403, 'REPORT_SCOPE_FORBIDDEN'),
      }),
    );
    renderApp('/parent/reports/children/student-9/sessions');

    expect(await screen.findByText('The report could not be produced.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
  });
});

describe('report files', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:report');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ['CSV', 'csv'],
    ['Excel', 'xlsx'],
  ])('downloads the %s file of the Parent report, complete', async (button, format) => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    storeSession();
    const api = mockApi(
      reportsApi({
        [`GET /reports/parent/${format}`]: {
          status: 200,
          body: new Blob(['a,b'], { type: 'text/csv' }),
          headers: { 'content-disposition': `attachment; filename="parent.${format}"` },
        },
      }),
    );
    renderApp('/parent/reports?period=LAST_MONTH');

    await screen.findByRole('article', { name: 'Omar Ahmed Mohamed' });
    await user.click(screen.getByRole('button', { name: button }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    // The same period, no page: the file is the complete report.
    expect(api.callsTo(`GET /reports/parent/${format}`).map((call) => call.params)).toEqual([
      { period: 'LAST_MONTH' },
    ]);
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe(`parent.${format}`);
  });

  it('downloads every session of a child as CSV', async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    storeSession();
    const api = mockApi(
      reportsApi({
        'GET /reports/student/sessions/csv': {
          status: 200,
          body: new Blob(['a,b'], { type: 'text/csv' }),
          headers: { 'content-disposition': 'attachment; filename="sessions.csv"' },
        },
      }),
    );
    renderApp('/parent/reports/children/student-1/sessions?period=LAST_MONTH&page=2');

    await screen.findAllByRole('article');
    await user.click(screen.getByRole('button', { name: 'CSV' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(api.callsTo('GET /reports/student/sessions/csv').map((call) => call.params)).toEqual([
      { period: 'LAST_MONTH', studentId: 'student-1' },
    ]);
  });
});
