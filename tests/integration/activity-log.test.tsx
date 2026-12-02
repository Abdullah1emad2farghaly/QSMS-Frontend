import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { AuthTokens } from '@/features/auth/types/auth.types';
import { changeLanguage } from '@/lib/i18n';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { dashboardRoutes, NO_DASHBOARD_DATA } from '../setup/dashboard-fixtures';
import { apiError, mockApi, ok, type FakeRequest, type FakeResponse } from '../setup/fake-api';
import { school, schoolPage } from '../setup/school-fixtures';
import { renderWithProviders } from '../setup/test-utils';

const ORG_1 = entity('ORGANIZATION', 'org-1', null, 'Al Huda Foundation');

function managerTokens(): AuthTokens {
  return tokens({
    roles: ['ORGANIZATION_MANAGER'],
    activeRole: 'ORGANIZATION_MANAGER',
    entityKind: 'ORGANIZATION',
    availableEntities: [ORG_1],
    activeEntity: ORG_1,
    autoSelected: true,
  });
}

function record(overrides: Record<string, unknown> = {}) {
  return {
    id: 'log-1',
    actorUserId: 'user-2',
    actorName: 'Mariam Adel Hassan',
    action: 'APPROVE',
    module: 'schools',
    entityType: 'School',
    entityTypeName: { ar: 'مدرسة', en: 'School' },
    entityId: 's-7',
    entityName: 'Dar Al Arqam School',
    before: { status: 'PENDING' },
    after: { status: 'APPROVED' },
    ipAddress: '10.0.0.8',
    userAgent: 'Mozilla/5.0',
    organizationId: 'org-1',
    organizationName: 'Al Huda Foundation',
    schoolId: 's-7',
    schoolName: 'Dar Al Arqam School',
    timestamp: '2026-11-29T09:30:00.000Z',
    ...overrides,
  };
}

const page = (items: unknown[], total = items.length, current = 1) =>
  ok(items, { page: current, pageSize: 20, total, totalPages: Math.max(1, Math.ceil(total / 20)) });

const BASE: Record<string, FakeResponse | ((request: FakeRequest) => FakeResponse)> = {
  'GET /organizations/org-1': ok({
    id: 'org-1',
    code: 'ORG-000001',
    name: 'Al Huda Foundation',
    status: 'ACTIVE',
    countryId: 'eg',
    address: { administrativeUnitId: null, villageName: null },
    createdAt: '2026-01-10T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z',
  }),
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

/** The value next to a label in the details dialog. */
function field(dialog: HTMLElement, label: string): HTMLElement {
  const term = within(dialog).getAllByText(label, { selector: 'dt' })[0];
  if (!term?.nextElementSibling) throw new Error(`No field "${label}"`);
  return term.nextElementSibling as HTMLElement;
}

const logQueries = (calls: FakeRequest[]) =>
  calls
    .filter((call) => call.method === 'GET' && call.path === '/audit-logs')
    .map((call) => call.params as Record<string, string>);

describe('activity log', () => {
  it('lists the active organization’s activity, newest first, paged by the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /audit-logs': (request) =>
        (request.params as Record<string, string>).page === '2'
          ? page(
              [
                record({
                  id: 'log-21',
                  actorName: null,
                  actorUserId: null,
                  action: 'STATUS_CHANGE',
                }),
              ],
              21,
              2,
            )
          : page([record()], 21),
    });
    renderApp('/org/activity-log');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Activity log' }),
    ).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Activity of the organization' });
    expect(within(table).getByText('Mariam Adel Hassan')).toBeInTheDocument();
    expect(within(table).getByText('Approved')).toBeInTheDocument();
    expect(screen.getByText('21 entries')).toBeInTheDocument();
    expect(logQueries(api.calls)[0]).toEqual({
      page: '1',
      pageSize: '20',
      sort: '-timestamp',
      'filter[organizationId]': 'org-1',
    });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await within(table).findByText('System')).toBeInTheDocument();
    expect(logQueries(api.calls).at(-1)).toMatchObject({ page: '2' });
  });

  it('sends only the documented filters', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, 'GET /audit-logs': page([record()]) });
    renderApp('/org/activity-log');
    await screen.findByRole('table', { name: 'Activity of the organization' });

    await user.click(screen.getByLabelText('Action'));
    await user.click(await screen.findByRole('option', { name: 'Approved' }));
    await user.click(await screen.findByRole('option', { name: 'Payment' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByLabelText('School'));
    await user.click(await screen.findByRole('option', { name: /Al Noor School/ }));
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } });
    fireEvent.change(screen.getByLabelText('To'), { target: { value: '2026-11-30' } });
    await user.click(screen.getByLabelText('Order'));
    await user.click(await screen.findByRole('option', { name: 'Oldest first' }));

    await waitFor(() =>
      expect(logQueries(api.calls).at(-1)).toEqual({
        page: '1',
        pageSize: '20',
        sort: 'timestamp',
        'filter[organizationId]': 'org-1',
        'filter[action]': 'APPROVE,PAYMENT',
        'filter[schoolId]': 's-1',
        'filter[from]': '2026-11-01',
        'filter[to]': '2026-11-30',
      }),
    );
    for (const query of logQueries(api.calls)) {
      expect(
        Object.keys(query).some((key) => key.includes('module') || key.includes('entityType')),
      ).toBe(false);
    }
  });

  it('does not ask for an end date before the start date', async () => {
    storeSession();
    const api = mockApi({ ...BASE, 'GET /audit-logs': page([record()]) });
    renderApp('/org/activity-log');
    await screen.findByRole('table', { name: 'Activity of the organization' });

    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-20' } });
    fireEvent.change(screen.getByLabelText(/^To/), { target: { value: '2026-11-10' } });
    expect(
      await screen.findByText('The end date must be on or after the start date.'),
    ).toBeInTheDocument();
    expect(logQueries(api.calls).some((query) => query['filter[to]'] === '2026-11-10')).toBe(false);
  });

  it('opens one entry from its row, with its before and after', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /audit-logs': page([record()]),
      'GET /audit-logs/log-1': ok(record()),
    });
    const router = renderApp('/org/activity-log');
    const table = await screen.findByRole('table', { name: 'Activity of the organization' });

    // The table is there while loading: wait for the row itself.
    await user.click(await within(table).findByText('Mariam Adel Hassan'));
    const dialog = await screen.findByRole('dialog', { name: 'Activity details' });
    expect(router.state.location.search).toBe('?record=log-1');
    expect(await within(dialog).findByText('10.0.0.8')).toBeInTheDocument();
    expect(within(dialog).getByText(/"APPROVED"/)).toBeInTheDocument();
    // The API's names (0.74.0), and the stored type kept as a technical detail.
    expect(field(dialog, 'Record type')).toHaveTextContent('School');
    expect(field(dialog, 'Record name')).toHaveTextContent('Dar Al Arqam School');
    expect(field(dialog, 'Organization')).toHaveTextContent('Al Huda Foundation');
    expect(field(dialog, 'School')).toHaveTextContent('Dar Al Arqam School');
    expect(field(dialog, 'By')).toHaveTextContent('Mariam Adel Hassan');
    expect(api.callsTo('GET /audit-logs/log-1')).toHaveLength(1);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(router.state.location.search).toBe(''));
  });

  it('shows the record type in the interface language and the names the API returns', async () => {
    storeSession();
    mockApi({
      ...BASE,
      'GET /audit-logs': page([
        record(),
        record({
          id: 'log-2',
          entityType: 'Subscription',
          entityTypeName: { ar: 'اشتراك', en: 'Subscription' },
          entityName: null,
          schoolName: 'Al Noor School',
        }),
      ]),
    });
    renderApp('/org/activity-log');

    const table = await screen.findByRole('table', { name: 'Activity of the organization' });
    await within(table).findByText('Subscription');
    const [, first, second] = within(table).getAllByRole('row') as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    expect(within(first).getByText('School')).toBeInTheDocument();
    expect(within(first).getByText('Dar Al Arqam School')).toBeInTheDocument();
    expect(within(first).getByText('At Dar Al Arqam School')).toBeInTheDocument();
    expect(within(second).getByText('Subscription')).toBeInTheDocument();
    expect(within(second).getByText('At Al Noor School')).toBeInTheDocument();
    // No name for this record: nothing in its place, never its id.
    expect(within(second).queryByText('s-7')).not.toBeInTheDocument();
  });

  it('says plainly which names are not available, and falls back to the stored type', async () => {
    storeSession();
    const bare = record({
      entityType: 'RegionAssignment',
      entityTypeName: null,
      entityName: null,
      organizationName: null,
      schoolId: null,
      schoolName: null,
    });
    mockApi({ ...BASE, 'GET /audit-logs': page([bare]), 'GET /audit-logs/log-1': ok(bare) });
    renderApp('/org/activity-log?record=log-1');

    const dialog = await screen.findByRole('dialog', { name: 'Activity details' });
    expect(await within(dialog).findByText('10.0.0.8')).toBeInTheDocument();
    expect(field(dialog, 'Record type')).toHaveTextContent('RegionAssignment');
    expect(field(dialog, 'Record name')).toHaveTextContent('Not available');
    expect(field(dialog, 'Organization')).toHaveTextContent('Not available');
    expect(field(dialog, 'School')).toHaveTextContent('Not available');
  });

  it('says when an entry is not available', async () => {
    storeSession();
    mockApi({
      ...BASE,
      'GET /audit-logs': page([record()]),
      'GET /audit-logs/log-9': apiError(404, 'AUDIT_RECORD_NOT_FOUND'),
    });
    renderApp('/org/activity-log?record=log-9');

    const dialog = await screen.findByRole('dialog', { name: 'Activity details' });
    expect(await within(dialog).findByText('This entry is not available.')).toBeInTheDocument();
  });

  it('explains a log that could not be loaded', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /audit-logs': apiError(500, 'INTERNAL_ERROR') });
    renderApp('/org/activity-log');

    expect(await screen.findByText('The activity log could not be loaded.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('separates no activity from no match', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /audit-logs': page([]) });
    renderApp('/org/activity-log');

    expect(await screen.findByText('No activity yet')).toBeInTheDocument();
  });

  it('reads in Arabic', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({ ...BASE, 'GET /audit-logs': page([record()]) });
    renderApp('/org/activity-log');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'سجل النشاط' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('موافقة')).toBeInTheDocument();
    expect(screen.getByText('إدخال واحد')).toBeInTheDocument();
    // The Arabic label the API returns, chosen by the interface language.
    const table = screen.getByRole('table', { name: 'نشاط المؤسسة' });
    expect(within(table).getByText('مدرسة')).toBeInTheDocument();
    expect(within(table).queryByText('School')).not.toBeInTheDocument();
  });
});
