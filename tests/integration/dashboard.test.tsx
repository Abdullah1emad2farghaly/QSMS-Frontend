import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { AuthTokens } from '@/features/auth/types/auth.types';
import { changeLanguage } from '@/lib/i18n';

import { entity, roleResult, storeSession, tokens } from '../setup/auth-fixtures';
import {
  activityAnswer,
  byActiveOrganization,
  countsAnswer,
  dashboardRoutes,
  NO_DASHBOARD_DATA,
  requestsAnswer,
  statisticsAnswer,
  type DashboardFixture,
} from '../setup/dashboard-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import { renderWithProviders } from '../setup/test-utils';

const ORG_1 = entity('ORGANIZATION', 'org-1', null, 'Al Huda Foundation');
const ORG_2 = entity('ORGANIZATION', 'org-2', null, 'Al Noor Foundation');

function organization(id: string, name: string) {
  return {
    id,
    code: id === 'org-1' ? 'ORG-000001' : 'ORG-000002',
    name,
    status: 'ACTIVE',
    countryId: 'eg',
    address: { administrativeUnitId: null, villageName: null },
    createdAt: '2026-01-10T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z',
  };
}

function managerTokens(entities = [ORG_1, ORG_2]): AuthTokens {
  return tokens({
    roles: ['ORGANIZATION_MANAGER'],
    activeRole: 'ORGANIZATION_MANAGER',
    entityKind: 'ORGANIZATION',
    availableEntities: entities,
    activeEntity: ORG_1,
    autoSelected: entities.length === 1,
  });
}

const HUDA: DashboardFixture = {
  counts: { total: 18, active: 12, pending: 3, inactive: 1, rejected: 2 },
  statistics: { schoolsCount: 12, groupsCount: 40, studentsCount: 1250 },
  requests: [
    {
      id: 'school-7',
      name: 'Dar Al Arqam School',
      code: 'SC-000007',
      place: 'Nasr City',
      applicantName: 'Omar Said',
    },
    { id: 'school-8', name: 'Al Furqan School', code: 'SC-000008' },
  ],
  requestsTotal: 3,
  activity: [
    { id: 'audit-1', actorName: 'Mona Adel', action: 'APPROVE', entityType: 'School' },
    {
      id: 'audit-2',
      actorName: null,
      actorUserId: null,
      action: 'CREATE',
      entityType: 'Subscription',
    },
    { id: 'audit-3', actorName: null, action: 'UPDATE', entityType: 'Timetable' },
  ],
};

const NOOR: DashboardFixture = {
  counts: { total: 4, active: 4, pending: 0, inactive: 0, rejected: 0 },
  statistics: { schoolsCount: 4, groupsCount: 9, studentsCount: 87 },
  requests: [],
  activity: [{ id: 'audit-9', actorName: 'Khaled Nour', action: 'CREATE', entityType: 'Group' }],
};

const BASE = {
  'GET /countries': ok({ items: [] }),
  'GET /organizations/org-1': ok(organization('org-1', 'Al Huda Foundation')),
  'GET /organizations/org-2': ok(organization('org-2', 'Al Noor Foundation')),
};

function renderApp(path = '/org') {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

/** The value shown under a key figure's label. */
function figure(label: string) {
  const term = screen.getByText(label, { selector: 'dt' });
  return term.parentElement as HTMLElement;
}

describe('organization dashboard', () => {
  it('is the Organization Manager home, filled from the API of the active organization only', async () => {
    storeSession();
    const api = mockApi({
      ...BASE,
      ...dashboardRoutes('org-1', HUDA),
      'POST /auth/refresh': ok(managerTokens()),
    });
    const router = renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Huda Foundation' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/org');
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Organization profile' })).not.toHaveAttribute(
      'aria-current',
    );

    // Key figures: schools and requests from /dashboard, students and groups from /statistics.
    await waitFor(() => expect(within(figure('Schools')).getByText('18')).toBeInTheDocument());
    expect(within(figure('Schools')).getByText('12 active')).toBeInTheDocument();
    expect(within(figure('Students')).getByText('1,250')).toBeInTheDocument();
    expect(within(figure('Groups')).getByText('40')).toBeInTheDocument();
    expect(within(figure('Requests awaiting a decision')).getByText('3')).toBeInTheDocument();

    // Status breakdown: exactly the four statuses the API returns, with their share.
    const breakdown = screen.getByRole('region', { name: 'Schools by status' });
    expect(within(breakdown).getByRole('img')).toHaveAccessibleName(
      '18 schools: Active 12, Pending approval 3, Inactive 1, Rejected 2',
    );
    const rows = within(breakdown).getAllByRole('listitem');
    expect(rows.map((row) => row.textContent)).toEqual([
      'Active1267%',
      'Pending approval317%',
      'Inactive16%',
      'Rejected211%',
    ]);

    // Pending requests: the newest page, and how many more are waiting.
    const requests = screen.getByRole('region', { name: 'School requests' });
    expect(await within(requests).findByText('Dar Al Arqam School')).toBeInTheDocument();
    expect(within(requests).getByText('SC-000007')).toBeInTheDocument();
    expect(within(requests).getByRole('link', { name: 'Dar Al Arqam School' })).toHaveAttribute(
      'href',
      '/org/school-requests/school-7',
    );
    expect(within(requests).getByText('Nasr City')).toBeInTheDocument();
    expect(within(requests).getByText('Submitted by Omar Said')).toBeInTheDocument();
    expect(within(requests).getByText('1 more waiting')).toBeInTheDocument();
    expect(within(requests).getByRole('link', { name: 'View all requests' })).toHaveAttribute(
      'href',
      '/org/school-requests',
    );

    // Recent activity: each entry as the API words it (0.84.0), with names; none invented.
    const activity = screen.getByRole('region', { name: 'Recent activity' });
    expect(await within(activity).findByText('Mona Adel approved the School.')).toHaveAttribute(
      'lang',
      'en',
    );
    expect(within(activity).getByText('The system created the Subscription.')).toBeInTheDocument();
    expect(within(activity).getByText('(unknown) updated the Timetable.')).toBeInTheDocument();

    // Every call is for org-1, and list requests are narrowed as documented.
    expect(api.callsTo('GET /organizations/org-1/dashboard')).toHaveLength(1);
    expect(api.callsTo('GET /organizations/org-1/statistics')).toHaveLength(1);
    expect(api.callsTo('GET /schools')[0]?.params).toEqual({
      'filter[status]': 'PENDING',
      sort: '-createdAt',
      pageSize: '5',
    });
    expect(api.callsTo('GET /audit-logs')[0]?.params).toEqual({
      'filter[organizationId]': 'org-1',
      sort: '-timestamp',
      pageSize: '6',
    });
    expect(api.calls.some((call) => call.path.includes('org-2'))).toBe(false);
  });

  it('keeps the organization profile one click away', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      ...dashboardRoutes('org-1', HUDA),
      'POST /auth/refresh': ok(managerTokens([ORG_1])),
    });
    const router = renderApp();

    const shortcuts = await screen.findByRole('region', { name: 'Sections' });
    expect(within(shortcuts).getAllByRole('link')).toHaveLength(4);
    expect(within(shortcuts).getByRole('link', { name: /School requests/ })).toHaveAttribute(
      'href',
      '/org/school-requests',
    );
    expect(within(shortcuts).getByRole('link', { name: /Schools/ })).toHaveAttribute(
      'href',
      '/org/schools',
    );
    expect(within(shortcuts).getByRole('link', { name: /Activity log/ })).toHaveAttribute(
      'href',
      '/org/activity-log',
    );
    expect(within(shortcuts).queryByText('Not available yet')).not.toBeInTheDocument();
    await user.click(within(shortcuts).getByRole('link', { name: /Organization profile/ }));

    expect(await screen.findByText('ORG-000001')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/org/organization');
  });

  it('tells a real zero from data it could not load, and retries one section', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      ...dashboardRoutes('org-1', NO_DASHBOARD_DATA),
      'GET /organizations/org-1/statistics': [
        apiError(500, 'INTERNAL_ERROR'),
        statisticsAnswer('org-1', {
          ...NO_DASHBOARD_DATA,
          statistics: { schoolsCount: 0, groupsCount: 2, studentsCount: 31 },
        }),
      ],
      'POST /auth/refresh': ok(managerTokens([ORG_1])),
    });
    renderApp();

    // /dashboard answered zeros: they are shown as zeros, with empty states.
    await waitFor(() => expect(within(figure('Schools')).getByText('0')).toBeInTheDocument());
    expect(
      within(figure('Requests awaiting a decision')).getByText('Nothing waiting'),
    ).toBeInTheDocument();
    expect(await screen.findByText('No schools yet')).toBeInTheDocument();
    expect(await screen.findByText('No requests waiting')).toBeInTheDocument();
    expect(await screen.findByText('No activity yet')).toBeInTheDocument();

    // /statistics failed: "Not available", never 0, and the other sections stay.
    await waitFor(() =>
      expect(within(figure('Students')).getByText('Not available')).toBeInTheDocument(),
    );
    expect(within(figure('Groups')).getByText('Not available')).toBeInTheDocument();
    expect(within(figure('Students')).queryByText('0')).not.toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('This section could not be loaded.');

    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(within(figure('Students')).getByText('31')).toBeInTheDocument());
    expect(within(figure('Groups')).getByText('2')).toBeInTheDocument();
    expect(api.callsTo('GET /organizations/org-1/statistics')).toHaveLength(2);
    expect(api.callsTo('GET /organizations/org-1/dashboard')).toHaveLength(1);
  });

  it('refreshes every section of the dashboard at once', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      ...dashboardRoutes('org-1', HUDA),
      'POST /auth/refresh': ok(managerTokens([ORG_1])),
    });
    renderApp();
    await screen.findByText('Dar Al Arqam School');
    await screen.findByText('Mona Adel approved the School.');
    const refresh = screen.getByRole('button', { name: 'Refresh' });
    await waitFor(() => expect(refresh).toBeEnabled());

    await user.click(refresh);

    await waitFor(() => expect(api.callsTo('GET /organizations/org-1/dashboard')).toHaveLength(2));
    expect(api.callsTo('GET /organizations/org-1/statistics')).toHaveLength(2);
    expect(api.callsTo('GET /schools')).toHaveLength(2);
    expect(api.callsTo('GET /audit-logs')).toHaveLength(2);
    expect(api.callsTo('GET /organizations/org-1')).toHaveLength(1);
  });

  it('switching organization reloads every section and never shows the previous one', async () => {
    const user = userEvent.setup();
    storeSession();
    let active = 'org-1';
    const api = mockApi({
      ...BASE,
      'GET /organizations/org-1/dashboard': countsAnswer('org-1', HUDA),
      'GET /organizations/org-1/statistics': statisticsAnswer('org-1', HUDA),
      'GET /organizations/org-2/dashboard': countsAnswer('org-2', NOOR),
      'GET /organizations/org-2/statistics': statisticsAnswer('org-2', NOOR),
      'GET /schools': byActiveOrganization(
        { 'org-1': requestsAnswer('org-1', HUDA), 'org-2': requestsAnswer('org-2', NOOR) },
        () => active,
      ),
      'GET /audit-logs': byActiveOrganization(
        { 'org-1': activityAnswer('org-1', HUDA), 'org-2': activityAnswer('org-2', NOOR) },
        () => active,
      ),
      'POST /auth/refresh': ok(managerTokens()),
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
    const router = renderApp();
    const visited: string[] = [];
    router.subscribe((state) => visited.push(state.location.pathname));
    await screen.findByText('Dar Al Arqam School');
    await screen.findByText('Mona Adel approved the School.');

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: 'Al Noor Foundation' }));

    // The switch sends the user home ('/'), which picks the new dashboard; wait until that has settled.
    await waitFor(() => {
      expect(visited).toContain('/');
      expect(router.state.location.pathname).toBe('/org');
      expect(router.state.navigation.state).toBe('idle');
    });
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Noor Foundation' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('Khaled Nour created the Group.')).toBeInTheDocument();
    await waitFor(() => expect(within(figure('Students')).getByText('87')).toBeInTheDocument());
    expect(within(figure('Schools')).getByText('4')).toBeInTheDocument();
    expect(await screen.findByText('No requests waiting')).toBeInTheDocument();

    for (const previous of [
      'Al Huda Foundation',
      'Dar Al Arqam School',
      'Mona Adel approved the School.',
      '1,250',
      '18',
    ]) {
      expect(screen.queryByText(previous)).not.toBeInTheDocument();
    }
    expect(api.callsTo('GET /organizations/org-2/dashboard')).toHaveLength(1);
    expect(api.callsTo('GET /organizations/org-2/statistics')).toHaveLength(1);
    expect(api.callsTo('GET /audit-logs').at(-1)?.params).toMatchObject({
      'filter[organizationId]': 'org-2',
    });
  });

  it('explains when the active organization is no longer available', async () => {
    storeSession();
    mockApi({
      ...BASE,
      ...dashboardRoutes('org-1', HUDA),
      'GET /organizations/org-1/dashboard': apiError(403, 'ACCESS_DENIED'),
      'POST /auth/refresh': ok(managerTokens([ORG_1])),
    });
    renderApp();

    expect(
      await screen.findByRole('heading', {
        name: 'This organization is no longer available to you',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose an organization' })).toBeInTheDocument();
  });

  it('reads in Arabic, right to left, with Arabic digits', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({
      ...BASE,
      ...dashboardRoutes('org-1', HUDA),
      'POST /auth/refresh': ok(managerTokens([ORG_1])),
    });
    renderApp();

    expect(await screen.findByRole('region', { name: 'المدارس حسب الحالة' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    // Digits follow the Arabic locale of the runtime's Intl data (Arabic-Indic with full ICU).
    const students = new Intl.NumberFormat('ar').format(1250);
    await waitFor(() => expect(within(figure('الطلاب')).getByText(students)).toBeInTheDocument());
    expect(await screen.findByText('مدرسة: موافقة')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'لوحة المتابعة' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
