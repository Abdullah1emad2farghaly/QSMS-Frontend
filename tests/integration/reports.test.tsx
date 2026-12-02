import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { AuthTokens } from '@/features/auth/types/auth.types';
import { changeLanguage } from '@/lib/i18n';

import { entity, roleResult, storeSession, tokens } from '../setup/auth-fixtures';
import { dashboardRoutes, NO_DASHBOARD_DATA } from '../setup/dashboard-fixtures';
import { apiError, mockApi, ok, type FakeRequest, type FakeResponse } from '../setup/fake-api';
import {
  EMPTY_PARENTS,
  EMPTY_PAYMENT,
  GROUP_REPORT,
  memorizationReport,
  parentReport,
  parentsReport,
  paymentReport,
  STUDENT_REPORT,
  TEACHER_REPORT,
} from '../setup/report-fixtures';
import { GEOGRAPHY, school, schoolPage } from '../setup/school-fixtures';
import { renderWithProviders } from '../setup/test-utils';

type User = ReturnType<typeof userEvent.setup>;

const ORG_1 = entity('ORGANIZATION', 'org-1', null, 'Al Huda Foundation');
const ORG_2 = entity('ORGANIZATION', 'org-2', null, 'Al Noor Foundation');

function managerTokens(entities = [ORG_1]): AuthTokens {
  return tokens({
    roles: ['ORGANIZATION_MANAGER'],
    activeRole: 'ORGANIZATION_MANAGER',
    entityKind: 'ORGANIZATION',
    availableEntities: entities,
    activeEntity: ORG_1,
    autoSelected: entities.length === 1,
  });
}

const organization = (id: string, name: string) =>
  ok({
    id,
    code: 'ORG-000001',
    name,
    status: 'ACTIVE',
    countryId: 'eg',
    address: { administrativeUnitId: null, villageName: null },
    createdAt: '2026-01-10T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z',
  });

const BASE: Record<string, FakeResponse | ((request: FakeRequest) => FakeResponse)> = {
  ...GEOGRAPHY,
  'GET /organizations/org-1': organization('org-1', 'Al Huda Foundation'),
  'GET /organizations/org-2': organization('org-2', 'Al Noor Foundation'),
  ...dashboardRoutes('org-1', NO_DASHBOARD_DATA),
  'POST /auth/refresh': ok(managerTokens()),
  'GET /schools': schoolPage([school()]),
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const queries = (calls: FakeRequest[], key: string) =>
  calls.filter((call) => `${call.method} ${call.path}` === key).map((call) => call.params);

async function choose(user: User, label: string | RegExp, option: RegExp) {
  await user.click(await screen.findByLabelText(label));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('reports hub', () => {
  it('lists every report the API offers; one parent is reached from the Parents list', async () => {
    storeSession();
    mockApi(BASE);
    renderApp('/org/reports');

    expect(await screen.findByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    const names = [
      'Subscriptions and payments',
      'Attendance',
      'Memorization',
      'Revision',
      'Evaluations',
      'Student report',
      'Group report',
      'Teacher report',
      'Parents',
    ];
    for (const name of names) {
      expect(screen.getByRole('link', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    }
    expect(screen.getByRole('link', { name: /^Parents/ })).toHaveAttribute(
      'href',
      '/org/reports/parents',
    );
    expect(screen.queryByRole('link', { name: /^Parent report/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Reports' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('aggregated reports', () => {
  it('shows the payment report of the active organization, every row, with no pages', async () => {
    storeSession();
    const api = mockApi({ ...BASE, 'GET /reports/payment': paymentReport() });
    renderApp('/org/reports/payment');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Subscriptions and payments' }),
    ).toBeInTheDocument();
    const figures = await screen.findByLabelText('Totals');
    expect(within(figures).getByText('Subscriptions').nextElementSibling).toHaveTextContent('40');
    expect(within(figures).getByText('Payments reversed').nextElementSibling).toHaveTextContent(
      '1',
    );
    const table = screen.getByRole('table', { name: 'By school and month' });
    expect(within(table).getByText('Al Noor School')).toBeInTheDocument();
    expect(within(table).getByText('November 2026')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    expect(screen.getByText(/^Covers Nov 1, 2026 to Nov 30, 2026/)).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/payment')).toEqual([{ period: 'THIS_MONTH' }]);
  });

  it('narrows by school and by area through the documented parameters', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/payment': (request) =>
        (request.params as Record<string, string>).administrativeUnitId
          ? EMPTY_PAYMENT
          : paymentReport(),
    });
    renderApp('/org/reports/payment');
    await screen.findByRole('table', { name: 'By school and month' });

    await choose(user, /^School/, /Al Noor School/);
    await waitFor(() =>
      expect(queries(api.calls, 'GET /reports/payment').at(-1)).toEqual({
        period: 'THIS_MONTH',
        schoolId: 's-1',
      }),
    );

    await choose(user, /^Governorate/, /Cairo/);
    await waitFor(() =>
      expect(queries(api.calls, 'GET /reports/payment').at(-1)).toEqual({
        period: 'THIS_MONTH',
        schoolId: 's-1',
        administrativeUnitId: 'gov-1',
      }),
    );
    // A genuinely empty area: the API's zeros and no rows, not an error.
    expect(await screen.findByText('No subscriptions or payments')).toBeInTheDocument();
    expect(screen.getByText('No subscriptions in this period.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('asks for both dates of a custom period and sends them only when valid', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, 'GET /reports/payment': paymentReport() });
    renderApp('/org/reports/payment');
    await screen.findByRole('table', { name: 'By school and month' });

    await choose(user, 'Period', /Custom dates/);
    expect(
      await screen.findByText('Choose both dates of the period to see the report.'),
    ).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/payment')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-20' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-10' } });
    expect(
      await screen.findByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/payment')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-25' } });
    await waitFor(() =>
      expect(queries(api.calls, 'GET /reports/payment').at(-1)).toEqual({
        period: 'CUSTOM',
        startDate: '2026-11-20',
        endDate: '2026-11-25',
      }),
    );
  });

  it('pages the memorization report on the server, totals over every row', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/memorization': (request) =>
        (request.params as Record<string, string>).page === '2'
          ? memorizationReport(2, 25, 'Bilal Kamal Fathy')
          : memorizationReport(1, 25, 'Yusuf Omar Said'),
    });
    renderApp('/org/reports/memorization');

    expect(await screen.findByText('Yusuf Omar Said')).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/memorization')[0]).toEqual({
      period: 'THIS_MONTH',
      page: '1',
      pageSize: '20',
    });
    expect(
      within(screen.getByLabelText('Totals')).getByText('Records').nextElementSibling,
    ).toHaveTextContent('120');

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Bilal Kamal Fathy')).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/memorization').at(-1)).toEqual({
      period: 'THIS_MONTH',
      page: '2',
      pageSize: '20',
    });
  });

  it('explains a report refused by the API, never showing zeros instead', async () => {
    storeSession();
    mockApi({
      ...BASE,
      'GET /reports/payment': apiError(403, 'REPORT_SCOPE_FORBIDDEN', {
        message: 'Outside your scope.',
      }),
    });
    renderApp('/org/reports/payment');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The report could not be produced.');
    expect(alert).toHaveTextContent(
      'The selected school, area or person is outside the organization you are working in.',
    );
    expect(screen.queryByLabelText('Totals')).not.toBeInTheDocument();
  });
});

describe('exports', () => {
  beforeEach(() => {
    // jsdom has no object URLs.
    URL.createObjectURL = vi.fn(() => 'blob:report');
    URL.revokeObjectURL = vi.fn();
  });

  it('downloads the complete file with the filters on screen, once at a time', async () => {
    const user = userEvent.setup();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    let release: () => void = () => undefined;
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/memorization': memorizationReport(1, 25, 'Yusuf Omar Said'),
      'GET /reports/memorization/csv': () =>
        new Promise<FakeResponse>((resolve) => {
          release = () =>
            resolve({
              status: 200,
              body: new Blob(['a,b'], { type: 'text/csv' }),
              headers: { 'content-disposition': 'attachment; filename="memorization-report.csv"' },
            });
        }),
    });
    renderApp('/org/reports/memorization');
    await screen.findByText('Yusuf Omar Said');

    const csv = screen.getByRole('button', { name: 'CSV' });
    await user.click(csv);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Excel' })).toBeDisabled());
    await user.click(screen.getByRole('button', { name: 'Excel' }));
    release();

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    // The same report, complete: no page is sent to the file endpoint.
    expect(queries(api.calls, 'GET /reports/memorization/csv')).toEqual([{ period: 'THIS_MONTH' }]);
    expect(api.callsTo('GET /reports/memorization/xlsx')).toHaveLength(0);
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe('memorization-report.csv');
  });

  it('says why a file could not be downloaded', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      'GET /reports/payment': paymentReport(),
      'GET /reports/payment/xlsx': apiError(403, 'REPORT_NOT_ALLOWED'),
    });
    renderApp('/org/reports/payment');
    await screen.findByRole('table', { name: 'By school and month' });

    await user.click(screen.getByRole('button', { name: 'Excel' }));
    expect(await screen.findByText('The file could not be downloaded.')).toBeInTheDocument();
    expect(
      screen.getByText('Reports are not available for your current role or organization.'),
    ).toBeInTheDocument();
  });
});

describe('detailed reports', () => {
  it('reports on one student chosen from a school of the active organization', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/schools/s-1/students': ok(
        [
          {
            id: 'st-1',
            schoolId: 's-1',
            fullName: 'Yusuf Omar Said',
            status: 'ACTIVE',
            joinDate: '2026-09-01',
            currentGroupId: 'g-1',
            currentGroupName: 'Al Fajr Circle',
          },
        ],
        { page: 1, pageSize: 50, total: 1, totalPages: 1 },
      ),
      'GET /reports/student': STUDENT_REPORT,
    });
    renderApp('/org/reports/student');

    expect(
      await screen.findByText('Choose a school and a student to see their report.'),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /reports/student')).toHaveLength(0);
    await choose(user, 'School', /Al Noor School/);
    await choose(user, 'Student', /Yusuf Omar Said/);

    expect(await screen.findByRole('heading', { name: 'Yusuf Omar Said' })).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/student').at(-1)).toEqual({
      period: 'THIS_MONTH',
      studentId: 'st-1',
      page: '1',
      pageSize: '20',
    });
    const exams = screen.getByRole('region', { name: 'Exam results' });
    expect(within(exams).getByText('7.5 of 10')).toBeInTheDocument();
    expect(within(exams).getByText('No score')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Subscriptions' })).toHaveTextContent('Unpaid');
    // No score in a category reads "No scores", never 0.
    expect(screen.getAllByText(/No scores/).length).toBeGreaterThan(0);
  });

  it('reports on one group with its teacher’s attendance', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/schools/s-1/groups': ok(
        [
          {
            id: 'g-1',
            schoolId: 's-1',
            name: 'Al Fajr Circle',
            status: 'ACTIVE',
            teacherId: 't-1',
            teacherName: 'Hassan Ali Mahmoud',
            studentsCount: 12,
          },
        ],
        { page: 1, pageSize: 50, total: 1, totalPages: 1 },
      ),
      'GET /reports/group': GROUP_REPORT,
    });
    renderApp('/org/reports/group');

    await choose(user, 'School', /Al Noor School/);
    await choose(user, 'Group', /Al Fajr Circle/);

    expect(await screen.findByRole('region', { name: "Teacher's attendance" })).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/group').at(-1)).toMatchObject({
      groupId: 'g-1',
      period: 'THIS_MONTH',
    });
    expect(
      within(screen.getByRole('table', { name: 'Students' })).getByText('18 of 20 present'),
    ).toBeInTheDocument();
  });

  it('reports on one teacher of the active organization', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /teachers/organizations/org-1': ok(
        [
          {
            id: 't-1',
            userId: 'user-3',
            organizationId: 'org-1',
            name: 'Hassan Ali Mahmoud',
            phone: '+201001113333',
            schoolIds: ['s-1'],
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
        { page: 1, pageSize: 100, total: 1, totalPages: 1 },
      ),
      'GET /reports/teacher': TEACHER_REPORT,
    });
    renderApp('/org/reports/teacher');

    await choose(user, 'Teacher', /Hassan Ali Mahmoud/);
    expect(await screen.findByRole('region', { name: 'Groups taught' })).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/teacher').at(-1)).toMatchObject({ teacherId: 't-1' });
    expect(screen.getByText('Still teaching')).toBeInTheDocument();
  });
});

describe('organization isolation', () => {
  it('never shows the previous organization’s report after switching', async () => {
    const user = userEvent.setup();
    storeSession();
    let active = 'org-1';
    const api = mockApi({
      ...BASE,
      ...dashboardRoutes('org-2', NO_DASHBOARD_DATA),
      'POST /auth/refresh': ok(managerTokens([ORG_1, ORG_2])),
      'GET /reports/payment': () =>
        paymentReport(active === 'org-1' ? 'Al Noor School' : 'Bayt Al Hikma School'),
      'POST /auth/switch-entity': () => {
        active = 'org-2';
        return ok(
          roleResult({
            roles: ['ORGANIZATION_MANAGER'],
            activeRole: 'ORGANIZATION_MANAGER',
            entityKind: 'ORGANIZATION',
            availableEntities: [ORG_1, ORG_2],
            activeEntity: ORG_2,
          }),
        );
      },
    });
    const router = renderApp('/org/reports/payment');
    await screen.findByText('Al Noor School');

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: 'Al Noor Foundation' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/org'));
    await waitFor(() => expect(router.state.navigation.state).toBe('idle'));

    await router.navigate('/org/reports/payment');
    expect(await screen.findByText('Bayt Al Hikma School')).toBeInTheDocument();
    expect(screen.queryByText('Al Noor School')).not.toBeInTheDocument();
    expect(api.callsTo('GET /reports/payment')).toHaveLength(2);
  });
});

describe('language', () => {
  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({ ...BASE, 'GET /reports/payment': paymentReport() });
    renderApp('/org/reports/payment');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'الاشتراكات والمدفوعات' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByRole('table', { name: 'حسب المدرسة والشهر' })).toBeInTheDocument();
  });
});

describe('parents list (0.74.0)', () => {
  it('lists the parents of the active organization, a page at a time, with no period', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/parents': (request) =>
        (request.params as Record<string, string>).page === '2'
          ? parentsReport(2, 21, 'Khaled Nour Saleh')
          : parentsReport(1, 21, 'Omar Said Abdel Rahman'),
    });
    renderApp('/org/reports/parents');

    expect(await screen.findByRole('heading', { level: 1, name: 'Parents' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Parents' });
    expect(
      await within(table).findByRole('link', { name: 'Omar Said Abdel Rahman' }),
    ).toHaveAttribute('href', '/org/reports/parent?parentId=p-1');
    expect(within(table).getByText('+201001234567')).toBeInTheDocument();
    expect(within(table).getByText('Yusuf Omar Said')).toBeInTheDocument();
    expect(within(table).getByText('Maryam Omar Said')).toBeInTheDocument();
    // totals.parents covers every page, not just this one.
    expect(
      within(screen.getByLabelText('Totals')).getByText('Parents').nextElementSibling,
    ).toHaveTextContent('21');
    expect(queries(api.calls, 'GET /reports/parents')[0]).toEqual({ page: '1', pageSize: '20' });
    // The API has no period, search or sort for this report.
    expect(screen.queryByLabelText('Period')).not.toBeInTheDocument();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/sort|order/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(
      await within(table).findByRole('link', { name: 'Khaled Nour Saleh' }),
    ).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/parents').at(-1)).toEqual({
      page: '2',
      pageSize: '20',
    });
  });

  it('narrows by school and area, and shows a genuinely empty list as empty', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/parents': (request) =>
        (request.params as Record<string, string>).administrativeUnitId
          ? EMPTY_PARENTS
          : parentsReport(1, 1, 'Omar Said Abdel Rahman'),
    });
    renderApp('/org/reports/parents');
    await screen.findByRole('link', { name: 'Omar Said Abdel Rahman' });

    await choose(user, /^School/, /Al Noor School/);
    await waitFor(() =>
      expect(queries(api.calls, 'GET /reports/parents').at(-1)).toEqual({
        schoolId: 's-1',
        page: '1',
        pageSize: '20',
      }),
    );
    await choose(user, /^Governorate/, /Cairo/);
    await waitFor(() =>
      expect(queries(api.calls, 'GET /reports/parents').at(-1)).toEqual({
        schoolId: 's-1',
        administrativeUnitId: 'gov-1',
        page: '1',
        pageSize: '20',
      }),
    );
    expect(await screen.findByText('No parents')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows a row without a name as unnamed, never as an id', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/parents': parentsReport(1, 1, null, 'p-9') });
    renderApp('/org/reports/parents');

    expect(await screen.findByRole('link', { name: 'Name not recorded' })).toHaveAttribute(
      'href',
      '/org/reports/parent?parentId=p-9',
    );
    expect(screen.queryByText('p-9')).not.toBeInTheDocument();
  });

  it('explains a refused report instead of showing an empty list', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/parents': apiError(403, 'REPORT_SCOPE_FORBIDDEN') });
    renderApp('/org/reports/parents');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'The selected school, area or person is outside the organization you are working in.',
    );
    expect(screen.queryByText('No parents')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Totals')).not.toBeInTheDocument();
  });

  it('explains a report the role may not run', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/parents': apiError(403, 'REPORT_NOT_ALLOWED') });
    renderApp('/org/reports/parents');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Reports are not available for your current role or organization.',
    );
  });

  it('retries a report that failed to load', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/parents': [
        apiError(500, 'INTERNAL_ERROR'),
        parentsReport(1, 1, 'Omar Said Abdel Rahman'),
      ],
    });
    renderApp('/org/reports/parents');

    const alert = await screen.findByRole('alert');
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Omar Said Abdel Rahman' })).toBeInTheDocument();
    expect(api.callsTo('GET /reports/parents')).toHaveLength(2);
  });

  describe('exports', () => {
    beforeEach(() => {
      // jsdom has no object URLs.
      URL.createObjectURL = vi.fn(() => 'blob:report');
      URL.revokeObjectURL = vi.fn();
    });

    it.each([
      ['CSV', 'csv', 'text/csv'],
      ['Excel', 'xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
    ])(
      'downloads the complete %s file with the filters on screen and no page',
      async (button, format, type) => {
        const user = userEvent.setup();
        const click = vi
          .spyOn(HTMLAnchorElement.prototype, 'click')
          .mockImplementation(() => undefined);
        storeSession();
        const api = mockApi({
          ...BASE,
          'GET /reports/parents': parentsReport(1, 21, 'Omar Said Abdel Rahman'),
          [`GET /reports/parents/${format}`]: { status: 200, body: new Blob(['x'], { type }) },
        });
        renderApp('/org/reports/parents');
        await screen.findByRole('link', { name: 'Omar Said Abdel Rahman' });
        await choose(user, /^School/, /Al Noor School/);
        await waitFor(() =>
          expect(queries(api.calls, 'GET /reports/parents').at(-1)).toMatchObject({
            schoolId: 's-1',
          }),
        );

        await user.click(screen.getByRole('button', { name: button }));
        await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
        expect(queries(api.calls, `GET /reports/parents/${format}`)).toEqual([{ schoolId: 's-1' }]);
        // No Content-Disposition: the fallback name, without a period (the report has none).
        expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe(
          `qsms-parents-report.${format}`,
        );
      },
    );
  });
});

describe('parent report', () => {
  it('reports on the parent opened from the list, with each child’s report', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/parents': parentsReport(1, 1, 'Omar Said Abdel Rahman'),
      'GET /reports/parent': parentReport(),
    });
    const router = renderApp('/org/reports/parents');

    await user.click(await screen.findByRole('link', { name: 'Omar Said Abdel Rahman' }));
    await waitFor(() => expect(router.state.location.search).toBe('?parentId=p-1'));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Parent report' }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('region', { name: 'Omar Said Abdel Rahman' }),
    ).toBeInTheDocument();
    expect(queries(api.calls, 'GET /reports/parent').at(-1)).toEqual({
      period: 'THIS_MONTH',
      parentId: 'p-1',
      page: '1',
      pageSize: '20',
    });
    // Every child is listed; the second has no recorded name.
    const parent = screen.getByRole('region', { name: 'Omar Said Abdel Rahman' });
    expect(within(parent).getByText('Yusuf Omar Said')).toBeInTheDocument();
    expect(within(parent).getByText('Name not recorded')).toBeInTheDocument();
    // The child's full student report, with the same rules (an absent exam has no score).
    const child = screen.getByRole('article', { name: 'Yusuf Omar Said' });
    expect(within(child).getByRole('region', { name: 'Exam results' })).toHaveTextContent(
      'No score',
    );
    expect(screen.getByRole('link', { name: 'Parents' })).toHaveAttribute(
      'href',
      '/org/reports/parents',
    );
  });

  it('asks for a parent when the address names none, and calls nothing', async () => {
    storeSession();
    const api = mockApi(BASE);
    renderApp('/org/reports/parent');

    expect(
      await screen.findByText('Open a parent from the Parents report to see their report.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the Parents report' })).toHaveAttribute(
      'href',
      '/org/reports/parents',
    );
    expect(api.callsTo('GET /reports/parent')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'CSV' })).toBeDisabled();
  });

  it('refuses a parent outside the active organization with the API’s reason', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/parent': apiError(403, 'REPORT_SCOPE_FORBIDDEN') });
    renderApp('/org/reports/parent?parentId=p-other');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'The selected school, area or person is outside the organization you are working in.',
    );
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });

  it('explains an invalid period sent to the API', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /reports/parent': apiError(400, 'INVALID_REPORT_PERIOD') });
    renderApp('/org/reports/parent?parentId=p-1');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The period is not valid. Check the dates and try again.',
    );
  });

  it('exports the parent’s complete report with the period and no page', async () => {
    const user = userEvent.setup();
    URL.createObjectURL = vi.fn(() => 'blob:report');
    URL.revokeObjectURL = vi.fn();
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /reports/parent': parentReport(),
      'GET /reports/parent/xlsx': { status: 200, body: new Blob(['x']) },
    });
    renderApp('/org/reports/parent?parentId=p-1');
    await screen.findByRole('article', { name: 'Yusuf Omar Said' });

    await user.click(screen.getByRole('button', { name: 'Excel' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(queries(api.calls, 'GET /reports/parent/xlsx')).toEqual([
      { period: 'THIS_MONTH', parentId: 'p-1' },
    ]);
  });
});
