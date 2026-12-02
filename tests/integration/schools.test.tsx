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
import {
  apiError,
  created,
  mockApi,
  ok,
  type FakeRequest,
  type FakeResponse,
} from '../setup/fake-api';
import { assignment, GEOGRAPHY, school, schoolPage } from '../setup/school-fixtures';
import { renderWithProviders } from '../setup/test-utils';

type User = ReturnType<typeof userEvent.setup>;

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

const BASE: Record<string, FakeResponse> = {
  ...GEOGRAPHY,
  'GET /organizations/org-1': ok(organization('org-1', 'Al Huda Foundation')),
  'GET /organizations/org-2': ok(organization('org-2', 'Al Noor Foundation')),
  ...dashboardRoutes('org-1', NO_DASHBOARD_DATA),
  'POST /auth/refresh': ok(managerTokens()),
};

const NOOR = school();
const FURQAN = school({
  id: 's-2',
  code: 'SC-000002',
  name: 'Al Furqan School',
  status: 'PENDING',
  administrativeUnitId: 'dist-2',
  administrativeUnit: {
    id: 'dist-2',
    name: 'Dokki',
    divisionType: { id: 'type-District', code: 'DISTRICT', name: 'District', pluralName: null },
    country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
    path: [
      {
        id: 'gov-2',
        name: 'Giza',
        divisionType: {
          id: 'type-Governorate',
          code: 'GOVERNORATE',
          name: 'Governorate',
          pluralName: null,
        },
      },
    ],
  },
  villageName: null,
  applicantUserId: 'user-9',
  applicantName: 'Omar Said',
  decidedBy: null,
  decidedAt: null,
});

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

/** The query of the last `GET /schools` call. */
const lastListQuery = (calls: FakeRequest[]) =>
  calls.filter((call) => call.path === '/schools').at(-1)?.params;

async function choose(user: User, label: string, option: RegExp) {
  await user.click(await screen.findByLabelText(label));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('schools list', () => {
  it('lists the schools of the active organization, newest first, from the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, 'GET /schools': schoolPage([FURQAN, NOOR], { total: 2 }) });
    const router = renderApp('/org/schools');

    expect(await screen.findByRole('heading', { level: 1, name: 'Schools' })).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Schools of the organization' });
    expect(await within(table).findByRole('link', { name: 'Al Noor School' })).toHaveAttribute(
      'href',
      '/org/schools/s-1',
    );
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0] as HTMLElement).getByText('Al Furqan School')).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText('Pending approval')).toBeInTheDocument();
    expect(within(rows[0] as HTMLElement).getByText('Dokki')).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText('SC-000001')).toBeInTheDocument();
    expect(
      within(rows[1] as HTMLElement).getByText('Ezbet El Nakhl, Nasr City'),
    ).toBeInTheDocument();
    expect(within(rows[1] as HTMLElement).getByText('Cairo')).toBeInTheDocument();
    expect(screen.getByText('2 schools')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Schools' })).toHaveAttribute('aria-current', 'page');
    expect(lastListQuery(api.calls)).toEqual({ page: '1', pageSize: '20', sort: '-createdAt' });
    expect(api.calls.some((call) => call.path.includes('org-2'))).toBe(false);

    // Anywhere in a row opens the school.
    await user.click(within(rows[1] as HTMLElement).getByText('Cairo'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/org/schools/s-1'));
  });

  it('searches, filters and sorts on the server, and keeps them in the address', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /schools': (request) => {
        const query = request.params as Record<string, string>;
        return query.search === 'zzz' ? schoolPage([]) : schoolPage([NOOR], { total: 1 });
      },
    });
    const router = renderApp('/org/schools');
    await screen.findByRole('link', { name: 'Al Noor School' });

    await user.type(screen.getByLabelText('Search'), 'Noor');
    await waitFor(() =>
      expect(lastListQuery(api.calls)).toMatchObject({ search: 'Noor', page: '1' }),
    );

    await user.click(screen.getByLabelText('Status'));
    await user.click(await screen.findByRole('option', { name: 'Active' }));
    await user.click(screen.getByRole('option', { name: 'Inactive' }));
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(lastListQuery(api.calls)).toMatchObject({ 'filter[status]': 'ACTIVE,INACTIVE' }),
    );

    await choose(user, 'Governorate', /Cairo/);
    await waitFor(() =>
      expect(lastListQuery(api.calls)).toMatchObject({
        'filter[administrativeUnitId]': 'gov-1',
        'filter[includeDescendants]': 'true',
      }),
    );

    await choose(user, 'Sort by', /Name, A to Z/);
    await waitFor(() => expect(lastListQuery(api.calls)).toMatchObject({ sort: 'name' }));
    expect(await screen.findByText('1 school matches')).toBeInTheDocument();
    expect(router.state.location.search).toBe(
      '?q=Noor&status=ACTIVE%2CINACTIVE&area=gov-1&sort=name',
    );

    // Nothing matches: say so, and offer to clear the filters.
    await user.clear(screen.getByLabelText('Search'));
    await user.type(screen.getByLabelText('Search'), 'zzz');
    expect(await screen.findByText('No schools match these filters')).toBeInTheDocument();
    const empty = screen.getByText('No schools match these filters').closest('[role="status"]');
    await user.click(within(empty as HTMLElement).getByRole('button', { name: 'Clear filters' }));

    await waitFor(() =>
      expect(lastListQuery(api.calls)).toEqual({ page: '1', pageSize: '20', sort: 'name' }),
    );
    expect(screen.getByLabelText('Search')).toHaveValue('');
    expect(router.state.location.search).toBe('?sort=name');
  });

  it('pages through the API pages', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /schools': (request) => {
        const page = (request.params as Record<string, string>).page;
        return page === '2'
          ? schoolPage([FURQAN], { page: 2, total: 21, totalPages: 2 })
          : schoolPage([NOOR], { page: 1, total: 21, totalPages: 2 });
      },
    });
    const router = renderApp('/org/schools');
    await screen.findByRole('link', { name: 'Al Noor School' });
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));

    expect(await screen.findByRole('link', { name: 'Al Furqan School' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Al Noor School' })).not.toBeInTheDocument();
    expect(lastListQuery(api.calls)).toMatchObject({ page: '2' });
    expect(router.state.location.search).toBe('?page=2');
  });

  it('invites to add the first school when the organization has none', async () => {
    storeSession();
    mockApi({ ...BASE, 'GET /schools': schoolPage([]) });
    renderApp('/org/schools');

    expect(await screen.findByText('No schools yet')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Add a school' })).toHaveLength(2);
    expect(screen.queryByText('No schools match these filters')).not.toBeInTheDocument();
  });

  it('shows a failure as a failure (never an empty list) and retries', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      'GET /schools': [apiError(500, 'INTERNAL_ERROR'), schoolPage([NOOR])],
    });
    renderApp('/org/schools');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The schools could not be loaded.');
    expect(screen.queryByText('No schools yet')).not.toBeInTheDocument();

    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Al Noor School' })).toBeInTheDocument();
    expect(api.callsTo('GET /schools')).toHaveLength(2);
  });

  it('never shows the previous organization’s schools after switching', async () => {
    const user = userEvent.setup();
    storeSession();
    let active = 'org-1';
    mockApi({
      ...BASE,
      ...dashboardRoutes('org-2', NO_DASHBOARD_DATA),
      'POST /auth/refresh': ok(managerTokens([ORG_1, ORG_2])),
      'GET /schools': () =>
        active === 'org-1'
          ? schoolPage([NOOR])
          : schoolPage([
              school({
                id: 's-9',
                name: 'Dar Al Arqam School',
                code: 'SC-000009',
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
    const router = renderApp('/org/schools');
    await screen.findByRole('link', { name: 'Al Noor School' });

    await user.click(screen.getByRole('button', { name: /Change role or workspace/ }));
    const switcher = await screen.findByRole('dialog', { name: 'Role and workspace' });
    await user.click(within(switcher).getByRole('button', { name: 'Al Noor Foundation' }));

    // The switch lands on the new organization's dashboard; its schools are a click away.
    await waitFor(() => expect(router.state.location.pathname).toBe('/org'));
    await waitFor(() => expect(router.state.navigation.state).toBe('idle'));
    await user.click(await screen.findByRole('link', { name: 'Schools' }));

    expect(await screen.findByRole('link', { name: 'Dar Al Arqam School' })).toBeInTheDocument();
    expect(screen.queryByText('Al Noor School')).not.toBeInTheDocument();
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi({ ...BASE, 'GET /schools': schoolPage([NOOR]) });
    renderApp('/org/schools');

    expect(await screen.findByRole('heading', { level: 1, name: 'المدارس' })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(await screen.findByText('مفعّلة')).toBeInTheDocument();
    expect(screen.getByText('مدرسة واحدة')).toBeInTheDocument();
  });
});

describe('school details', () => {
  const DETAILS: Record<string, FakeResponse> = {
    ...BASE,
    'GET /schools/s-1': ok(NOOR),
    'GET /schools/s-1/manager': ok({ schoolId: 's-1', manager: assignment() }),
    'GET /schools/s-1/manager/history': ok([
      assignment({
        id: 'assign-0',
        userId: 'user-4',
        source: 'ASSIGNMENT',
        assignedAt: '2026-01-25T09:00:00.000Z',
        revokedAt: '2026-01-31T09:00:00.000Z',
        revokedBy: 'user-1',
        isActive: false,
        user: { id: 'user-4', fullName: 'Khaled Nour', phone: '+201001119999', isActive: false },
      }),
      assignment(),
    ]),
  };

  it('shows what the API returns about the school and its manager', async () => {
    storeSession();
    mockApi(DETAILS);
    renderApp('/org/schools/s-1');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Noor School' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText('SC-000001').length).toBeGreaterThan(0);
    const location = screen.getByRole('region', { name: 'Location' });
    expect(within(location).getByText('Cairo')).toBeInTheDocument();
    expect(within(location).getByText('Nasr City')).toBeInTheDocument();
    expect(within(location).getByText('Ezbet El Nakhl')).toBeInTheDocument();
    expect(within(location).getByText('Accurate to 8 m')).toBeInTheDocument();
    expect(within(location).getByRole('link', { name: 'View on map' })).toHaveAttribute(
      'target',
      '_blank',
    );
    expect(screen.getByRole('region', { name: 'Record' })).toHaveTextContent(
      'Added by the organization',
    );

    const manager = screen.getByRole('region', { name: 'School manager' });
    expect(await within(manager).findByText('Mona Adel Hassan')).toBeInTheDocument();
    expect(within(manager).getByText('+201001112223')).toBeInTheDocument();
    expect(
      within(manager).getByText(/Manager since .* Became manager when the school was approved\./),
    ).toBeInTheDocument();
    // History: only the ended assignment is listed as previous.
    expect(await within(manager).findByText('Khaled Nour')).toBeInTheDocument();
    expect(within(manager).getByText('Account inactive')).toBeInTheDocument();
    expect(within(manager).getAllByRole('listitem')).toHaveLength(1);

    // A school has one manager at most: with one in place, only ending is offered.
    expect(within(manager).getByRole('button', { name: 'End assignment' })).toBeInTheDocument();
    expect(
      within(manager).queryByRole('button', { name: 'Assign manager' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reactivate' })).not.toBeInTheDocument();
  });

  it('says when a school has never had a manager', async () => {
    storeSession();
    mockApi({
      ...DETAILS,
      'GET /schools/s-1': ok(FURQAN),
      'GET /schools/s-2': ok(FURQAN),
      'GET /schools/s-2/manager': ok({ schoolId: 's-2', manager: null }),
      'GET /schools/s-2/manager/history': ok([]),
    });
    renderApp('/org/schools/s-2');

    expect(
      await screen.findByText('This school has no manager at the moment.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('This school has never had a manager.')).toBeInTheDocument();
    // A PENDING school can be neither deactivated nor reactivated; its request is reviewed elsewhere.
    expect(screen.getByText(/waiting for approval/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Review the request' })).toHaveAttribute(
      'href',
      '/org/school-requests/s-2',
    );
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Record' })).toHaveTextContent(
      'Requested by Omar Said',
    );
  });

  it('deactivates after confirmation and shows the API’s new status', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...DETAILS,
      'POST /schools/s-1/deactivate': ok(school({ status: 'INACTIVE' })),
    });
    renderApp('/org/schools/s-1');

    await user.click(await screen.findByRole('button', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Deactivate Al Noor School?' });
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate school' }));

    expect(await screen.findByText('Al Noor School is now inactive.')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Reactivate' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument();
    expect(api.callsTo('POST /schools/s-1/deactivate')).toHaveLength(1);
  });

  it('keeps the dialog open with the API’s reason when a change is refused', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...DETAILS,
      'POST /schools/s-1/deactivate': apiError(422, 'SCHOOL_ORGANIZATION_INACTIVE', {
        message: 'The organization is inactive.',
      }),
    });
    renderApp('/org/schools/s-1');

    await user.click(await screen.findByRole('button', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Deactivate Al Noor School?' });
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate school' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getAllByText('Active').length).toBeGreaterThan(0);
  });

  it('changes the address to a unit of the last level', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...DETAILS,
      'PUT /schools/s-1/administrative-unit': ok(
        school({
          administrativeUnitId: 'dist-2',
          administrativeUnit: {
            id: 'dist-2',
            name: 'Dokki',
            divisionType: {
              id: 'type-District',
              code: 'DISTRICT',
              name: 'District',
              pluralName: null,
            },
            country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
            path: [
              {
                id: 'gov-2',
                name: 'Giza',
                divisionType: {
                  id: 'type-Governorate',
                  code: 'GOVERNORATE',
                  name: 'Governorate',
                  pluralName: null,
                },
              },
            ],
          },
        }),
      ),
    });
    renderApp('/org/schools/s-1');

    await user.click(await screen.findByRole('button', { name: 'Change address' }));
    const dialog = await screen.findByRole('dialog', { name: "Change the school's address" });
    expect(
      within(dialog).getByText(/The locality \(Ezbet El Nakhl\) stays as it is/),
    ).toBeInTheDocument();
    const save = within(dialog).getByRole('button', { name: 'Save address' });
    expect(save).toBeDisabled();

    await choose(user, 'Governorate', /Giza/);
    await choose(user, 'District', /Dokki/);
    await user.click(save);

    expect(
      await screen.findByText('The address of Al Noor School was updated.'),
    ).toBeInTheDocument();
    expect(api.callsTo('PUT /schools/s-1/administrative-unit')[0]?.body).toEqual({
      administrativeUnitId: 'dist-2',
    });
    const location = screen.getByRole('region', { name: 'Location' });
    expect(await within(location).findByText('Dokki')).toBeInTheDocument();
  });

  it('never shows a school of another organization', async () => {
    storeSession();
    mockApi({ ...DETAILS, 'GET /schools/s-7': apiError(403, 'ACCESS_DENIED') });
    renderApp('/org/schools/s-7');
    expect(
      await screen.findByRole('heading', { name: "This school isn't available" }),
    ).toBeInTheDocument();
  });

  it('does not display a school the API returns for another organization', async () => {
    storeSession();
    mockApi({
      ...DETAILS,
      'GET /schools/s-8': ok(
        school({ id: 's-8', name: 'Foreign School', organizationId: 'org-2' }),
      ),
    });
    renderApp('/org/schools/s-8');
    expect(
      await screen.findByRole('heading', { name: "This school isn't available" }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Foreign School')).not.toBeInTheDocument();
  });
});

describe('add a school', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({
            coords: { latitude: 30.0444, longitude: 31.2357, accuracy: 8 },
            timestamp: Date.now(),
          } as unknown as GeolocationPosition),
      },
    });
  });

  it('creates a PENDING school in the active organization and opens it', async () => {
    const user = userEvent.setup();
    storeSession();
    const createdSchool = school({
      id: 's-3',
      name: 'Dar Al Qalam School',
      code: 'SC-000003',
      status: 'PENDING',
      decidedAt: null,
    });
    const api = mockApi({
      ...BASE,
      'POST /schools': created(createdSchool),
      'GET /schools/s-3': ok(createdSchool),
      'GET /schools/s-3/manager': ok({ schoolId: 's-3', manager: null }),
      'GET /schools/s-3/manager/history': ok([]),
    });
    const router = renderApp('/org/schools/new');

    await user.type(await screen.findByLabelText('School name'), 'Dar Al Qalam School');
    // The country is the organization's: only its units are asked.
    expect(screen.queryByLabelText('Country')).not.toBeInTheDocument();
    await choose(user, 'Governorate', /Cairo/);
    await choose(user, 'District', /Nasr City/);
    await user.type(await screen.findByLabelText(/Village or neighborhood/), 'Ezbet El Nakhl');
    await user.click(screen.getByRole('button', { name: 'Use my current location' }));
    await user.click(screen.getByRole('button', { name: 'Add school' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Dar Al Qalam School' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/org/schools/s-3');
    expect(api.callsTo('POST /schools')[0]?.body).toEqual({
      organizationId: 'org-1',
      school: {
        name: 'Dar Al Qalam School',
        administrativeUnitId: 'dist-1',
        villageName: 'Ezbet El Nakhl',
        gps: { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 },
      },
    });
  });

  it('puts a duplicate name back on the name field', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      'POST /schools': apiError(409, 'SCHOOL_NAME_ALREADY_EXISTS', {
        message: 'This name is already used.',
      }),
    });
    renderApp('/org/schools/new');

    await user.type(await screen.findByLabelText('School name'), 'Al Noor School');
    await choose(user, 'Governorate', /Cairo/);
    await choose(user, 'District', /Nasr City/);
    await user.click(screen.getByRole('button', { name: 'Use my current location' }));
    await user.click(screen.getByRole('button', { name: 'Add school' }));

    await waitFor(() =>
      expect(screen.getByLabelText('School name')).toHaveAttribute('aria-invalid', 'true'),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Add a school' })).toBeInTheDocument();
  });

  it('validates before calling the API', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi(BASE);
    renderApp('/org/schools/new');

    await user.click(await screen.findByRole('button', { name: 'Add school' }));

    expect((await screen.findAllByText('This field is required.')).length).toBeGreaterThan(0);
    expect(api.callsTo('POST /schools')).toHaveLength(0);
  });
});
