import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { AuthTokens } from '@/features/auth/types/auth.types';
import { changeLanguage } from '@/lib/i18n';

import { entity, roleResult, storeSession, tokens } from '../setup/auth-fixtures';
import { dashboardRoutes, NO_DASHBOARD_DATA } from '../setup/dashboard-fixtures';
import { apiError, mockApi, ok, type FakeRequest, type FakeResponse } from '../setup/fake-api';
import { assignment, GEOGRAPHY, school, schoolPage } from '../setup/school-fixtures';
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

/** A request sent by an applicant (they become its manager on approval). */
const REQUEST = school({
  id: 's-2',
  code: 'SC-000002',
  name: 'Al Furqan School',
  status: 'PENDING',
  applicantUserId: 'user-9',
  applicantName: 'Omar Said',
  decidedBy: null,
  decidedAt: null,
  createdAt: '2026-11-28T09:00:00.000Z',
});
/** A school added by the organization itself (no requester). */
const ADDED = school({
  id: 's-3',
  code: 'SC-000003',
  name: 'Dar Al Qalam School',
  status: 'PENDING',
  villageName: null,
  decidedBy: null,
  decidedAt: null,
  createdAt: '2026-11-29T09:00:00.000Z',
});

const BASE: Record<string, FakeResponse> = {
  ...GEOGRAPHY,
  'GET /organizations/org-1': ok(organization('org-1', 'Al Huda Foundation')),
  'GET /organizations/org-2': ok(organization('org-2', 'Al Noor Foundation')),
  ...dashboardRoutes('org-1', NO_DASHBOARD_DATA),
  'POST /auth/refresh': ok(managerTokens()),
  'GET /schools/s-2': ok(REQUEST),
  'GET /schools/s-2/manager': ok({ schoolId: 's-2', manager: null }),
  'GET /schools/s-2/manager/history': ok([]),
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

const listCalls = (calls: FakeRequest[]) => calls.filter((call) => call.path === '/schools');

describe('school requests list', () => {
  it('lists the PENDING schools of the active organization, oldest first', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, 'GET /schools': schoolPage([REQUEST, ADDED]) });
    const router = renderApp('/org/school-requests');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'School requests' }),
    ).toBeInTheDocument();
    const table = await screen.findByRole('table', {
      name: 'School requests waiting for a decision',
    });
    expect(await within(table).findByRole('link', { name: 'Al Furqan School' })).toHaveAttribute(
      'href',
      '/org/school-requests/s-2',
    );
    const rows = within(table).getAllByRole('row').slice(1);
    expect(within(rows[0] as HTMLElement).getByText('Omar Said')).toBeInTheDocument();
    expect(
      within(rows[1] as HTMLElement).getByText('Added by the organization'),
    ).toBeInTheDocument();
    expect(screen.getByText('2 requests waiting')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'School requests' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // The status is fixed by the page, not offered as a filter.
    expect(screen.queryByLabelText('Status')).not.toBeInTheDocument();
    expect(listCalls(api.calls)[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: 'createdAt',
      'filter[status]': 'PENDING',
    });

    // Anywhere in a row opens its review.
    await user.click(within(rows[0] as HTMLElement).getByText('Omar Said'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/org/school-requests/s-2'));
    expect(await screen.findByRole('button', { name: 'Approve' })).toBeInTheDocument();
  });

  it('searches and pages on the server, always for PENDING schools', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /schools': (request) => {
        const query = request.params as Record<string, string>;
        if (query.search === 'zzz') return schoolPage([]);
        return query.page === '2'
          ? schoolPage([ADDED], { page: 2, total: 21, totalPages: 2 })
          : schoolPage([REQUEST], { page: 1, total: 21, totalPages: 2 });
      },
    });
    renderApp('/org/school-requests');
    await screen.findByRole('link', { name: 'Al Furqan School' });

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('link', { name: 'Dar Al Qalam School' })).toBeInTheDocument();
    expect(listCalls(api.calls).at(-1)?.params).toMatchObject({
      page: '2',
      'filter[status]': 'PENDING',
    });

    await user.type(screen.getByLabelText('Search'), 'zzz');
    expect(await screen.findByText('No requests match these filters')).toBeInTheDocument();
    expect(listCalls(api.calls).at(-1)?.params).toMatchObject({
      search: 'zzz',
      page: '1',
      'filter[status]': 'PENDING',
    });
  });

  it('says when nothing is waiting', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /schools': schoolPage([]) });
    renderApp('/org/school-requests');
    expect(await screen.findByText('No requests waiting')).toBeInTheDocument();
  });

  it('shows a failure as a failure and retries', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({ ...BASE, 'GET /schools': [apiError(500, 'INTERNAL_ERROR'), schoolPage([REQUEST])] });
    renderApp('/org/school-requests');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The school requests could not be loaded.');
    expect(screen.queryByText('No requests waiting')).not.toBeInTheDocument();
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Al Furqan School' })).toBeInTheDocument();
  });

  it('never shows the previous organization’s requests after switching', async () => {
    const user = userEvent.setup();
    storeSession();
    let active = 'org-1';
    mockApi({
      ...BASE,
      ...dashboardRoutes('org-2', NO_DASHBOARD_DATA),
      'POST /auth/refresh': ok(managerTokens([ORG_1, ORG_2])),
      'GET /schools': () =>
        active === 'org-1'
          ? schoolPage([REQUEST])
          : schoolPage([
              school({
                id: 's-9',
                name: 'Bayt Al Hikma School',
                status: 'PENDING',
                organizationId: 'org-2',
              }),
            ]),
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
    const router = renderApp('/org/school-requests');
    await screen.findByRole('link', { name: 'Al Furqan School' });

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: 'Al Noor Foundation' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/org'));
    await waitFor(() => expect(router.state.navigation.state).toBe('idle'));
    await user.click(await screen.findByRole('link', { name: 'School requests' }));

    expect(await screen.findByRole('link', { name: 'Bayt Al Hikma School' })).toBeInTheDocument();
    expect(screen.queryByText('Al Furqan School')).not.toBeInTheDocument();
  });
});

describe('reviewing a request', () => {
  let coords = { latitude: 30.05, longitude: 31.24, accuracy: 6 };

  beforeEach(() => {
    coords = { latitude: 30.05, longitude: 31.24, accuracy: 6 };
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({ coords, timestamp: Date.now() } as unknown as GeolocationPosition),
      },
    });
  });

  it('shows what the API returns about the request', async () => {
    storeSession();
    mockApi(BASE);
    renderApp('/org/school-requests/s-2');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Furqan School' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pending approval')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Request' })).toHaveTextContent(
      'Requested by Omar Said',
    );
    const location = screen.getByRole('region', { name: 'Location' });
    expect(within(location).getByText('Nasr City')).toBeInTheDocument();
    expect(within(location).getByText('Accurate to 8 m')).toBeInTheDocument();
    for (const action of ['Approve', 'Reject', 'Correct GPS']) {
      expect(screen.getByRole('button', { name: action })).toBeInTheDocument();
    }
  });

  it('approves once after confirmation, then reflects the API’s answer everywhere', async () => {
    const user = userEvent.setup();
    storeSession();
    let approved = false;
    let release: () => void = () => undefined;
    const api = mockApi({
      ...BASE,
      'GET /schools': () => schoolPage(approved ? [] : [REQUEST]),
      'POST /schools/s-2/approve': () =>
        new Promise<FakeResponse>((resolve) => {
          release = () => {
            approved = true;
            resolve(
              ok({
                school: {
                  ...REQUEST,
                  status: 'ACTIVE',
                  decidedBy: 'user-1',
                  decidedAt: '2026-11-30T10:00:00.000Z',
                },
                manager: assignment({ schoolId: 's-2', userId: 'user-9', user: undefined }),
              }),
            );
          };
        }),
    });
    const router = renderApp('/org/school-requests');
    await user.click(await screen.findByRole('link', { name: 'Al Furqan School' }));

    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Approve Al Furqan School?' });
    expect(dialog).toHaveTextContent(
      'The school becomes active and Omar Said becomes its manager.',
    );
    const confirm = within(dialog).getByRole('button', { name: 'Approve request' });
    await user.click(confirm);

    // While the API works, the request cannot be sent twice.
    await waitFor(() => expect(confirm).toBeDisabled());
    await user.click(confirm);
    expect(api.callsTo('POST /schools/s-2/approve')).toHaveLength(1);
    release();

    expect(await screen.findByText('Al Furqan School was approved.')).toBeInTheDocument();
    expect(await screen.findByText(/^Approved on/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open the school' })).toHaveAttribute(
      'href',
      '/org/schools/s-2',
    );
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Correct GPS' })).not.toBeInTheDocument();

    // The list was invalidated: back on it, the request is gone.
    await router.navigate('/org/school-requests');
    expect(await screen.findByText('No requests waiting')).toBeInTheDocument();
  });

  it('keeps the request when the API refuses the approval, and reloads it', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /schools/s-2': [
        ok(REQUEST),
        ok({
          ...REQUEST,
          status: 'REJECTED',
          decidedAt: '2026-11-30T10:00:00.000Z',
          rejectionReason: 'Duplicate request.',
        }),
      ],
      'POST /schools/s-2/approve': apiError(422, 'SCHOOL_INVALID_STATUS_TRANSITION', {
        message: 'The school is not pending.',
      }),
    });
    renderApp('/org/school-requests/s-2');

    await user.click(await screen.findByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Approve Al Furqan School?' });
    await user.click(within(dialog).getByRole('button', { name: 'Approve request' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    // Someone else decided meanwhile: the page reloads; the dialog keeps the API's reason until closed.
    await waitFor(() => expect(api.callsTo('GET /schools/s-2')).toHaveLength(2));
    expect(within(dialog).getByRole('alert')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Duplicate request.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('rejects only with a reason, and says rejection is final', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'POST /schools/s-2/reject': ok({
        ...REQUEST,
        status: 'REJECTED',
        decidedAt: '2026-11-30T10:00:00.000Z',
        rejectionReason: 'The address is outside our area.',
      }),
    });
    renderApp('/org/school-requests/s-2');

    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject Al Furqan School?' });
    expect(dialog).toHaveTextContent(/Rejection is final/);

    await user.type(within(dialog).getByLabelText('Reason'), '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Reject request' }));
    expect(
      await within(dialog).findByText('Write the reason for rejecting the request.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /schools/s-2/reject')).toHaveLength(0);

    await user.type(within(dialog).getByLabelText('Reason'), 'The address is outside our area.  ');
    await user.click(within(dialog).getByRole('button', { name: 'Reject request' }));

    expect(await screen.findByText('Al Furqan School was rejected.')).toBeInTheDocument();
    expect(api.callsTo('POST /schools/s-2/reject')[0]?.body).toEqual({
      reason: 'The address is outside our area.',
    });
    expect(await screen.findByText(/^Rejected on/)).toBeInTheDocument();
    expect(screen.getByText('The address is outside our area.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('shows the API’s reason when a rejection is refused', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      'POST /schools/s-2/reject': apiError(422, 'SCHOOL_ORGANIZATION_INACTIVE', {
        message: 'The organization is inactive.',
      }),
    });
    renderApp('/org/school-requests/s-2');

    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject Al Furqan School?' });
    await user.type(within(dialog).getByLabelText('Reason'), 'Outside our area.');
    await user.click(within(dialog).getByRole('button', { name: 'Reject request' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Reject Al Furqan School?' })).toBeInTheDocument();
  });

  it('corrects the GPS with a device reading of 20 m or better, and nothing else', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'PATCH /schools/s-2/gps': ok({
        ...REQUEST,
        gps: { latitude: 30.05, longitude: 31.24, accuracyMeters: 6 },
      }),
    });
    renderApp('/org/school-requests/s-2');

    await user.click(await screen.findByRole('button', { name: 'Correct GPS' }));
    const dialog = await screen.findByRole('dialog', { name: 'Correct the GPS position' });
    const save = within(dialog).getByRole('button', { name: 'Save position' });
    expect(save).toBeDisabled();

    // A coarse reading cannot be saved.
    coords = { latitude: 30.05, longitude: 31.24, accuracy: 35 };
    await user.click(within(dialog).getByRole('button', { name: 'Use my current location' }));
    expect(save).toBeDisabled();

    coords = { latitude: 30.05, longitude: 31.24, accuracy: 6 };
    await user.click(within(dialog).getByRole('button', { name: 'Capture again' }));
    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    expect(
      await screen.findByText('The GPS position of Al Furqan School was corrected.'),
    ).toBeInTheDocument();
    expect(api.callsTo('PATCH /schools/s-2/gps')[0]?.body).toEqual({
      gps: { latitude: 30.05, longitude: 31.24, accuracyMeters: 6 },
    });
    expect(api.calls.some((call) => call.path.endsWith('/administrative-unit'))).toBe(false);
    expect(
      within(screen.getByRole('region', { name: 'Location' })).getByText('Accurate to 6 m'),
    ).toBeInTheDocument();
  });

  it('shows the API’s reason when the GPS is locked', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      'PATCH /schools/s-2/gps': apiError(422, 'SCHOOL_GPS_LOCKED', {
        message: 'The GPS can no longer change.',
      }),
    });
    renderApp('/org/school-requests/s-2');

    await user.click(await screen.findByRole('button', { name: 'Correct GPS' }));
    const dialog = await screen.findByRole('dialog', { name: 'Correct the GPS position' });
    await user.click(within(dialog).getByRole('button', { name: 'Use my current location' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save position' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
  });

  it('offers no review action for a school that is no longer pending', async () => {
    storeSession();
    mockApi({
      ...BASE,
      'GET /schools/s-1': ok(school()),
    });
    renderApp('/org/school-requests/s-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Noor School' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Approved on/)).toBeInTheDocument();
    for (const action of ['Approve', 'Reject', 'Correct GPS']) {
      expect(screen.queryByRole('button', { name: action })).not.toBeInTheDocument();
    }
  });

  it('never shows a school the API refuses (403)', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /schools/s-7': apiError(403, 'ACCESS_DENIED') });
    renderApp('/org/school-requests/s-7');
    expect(
      await screen.findByRole('heading', { name: "This school isn't available" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to school requests' })).toHaveAttribute(
      'href',
      '/org/school-requests',
    );
  });

  it('never shows or acts on a school returned for another organization', async () => {
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /schools/s-8': ok({
        ...REQUEST,
        id: 's-8',
        name: 'Foreign School',
        organizationId: 'org-2',
      }),
    });
    renderApp('/org/school-requests/s-8');
    expect(
      await screen.findByRole('heading', { name: "This school isn't available" }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Foreign School')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    expect(
      api.calls.some((call) => call.method !== 'GET' && call.path.startsWith('/schools')),
    ).toBe(false);
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(BASE);
    renderApp('/org/school-requests/s-2');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Furqan School' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('button', { name: 'موافقة' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'رفض' })).toBeInTheDocument();
  });
});
