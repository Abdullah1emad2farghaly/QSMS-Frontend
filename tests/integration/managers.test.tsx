import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { AuthTokens } from '@/features/auth/types/auth.types';
import { changeLanguage } from '@/lib/i18n';

import { entity, storeSession, tokens } from '../setup/auth-fixtures';
import { dashboardRoutes, NO_DASHBOARD_DATA } from '../setup/dashboard-fixtures';
import {
  apiError,
  created,
  mockApi,
  ok,
  type FakeRequest,
  type FakeResponse,
} from '../setup/fake-api';
import { assignment, GEOGRAPHY, school } from '../setup/school-fixtures';
import { renderWithProviders } from '../setup/test-utils';

type User = ReturnType<typeof userEvent.setup>;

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

const PEOPLE = [
  { id: 'user-5', fullName: 'Mona Adel Hassan', phone: '+201001112223', linkedAs: ['TEACHER'] },
  {
    id: 'user-6',
    fullName: 'Khaled Nour Saleh',
    phone: '+201001114444',
    linkedAs: ['REGION_MANAGER', 'PARENT'],
  },
  { id: 'user-7', fullName: null, phone: '+201001117777', linkedAs: ['TEACHER'] },
];

/** `GET /organizations/org-1/users`: filtered like the API (name or phone). */
const usersAnswer = (request: FakeRequest) => {
  const search = (
    (request.params as Record<string, string> | undefined)?.search ?? ''
  ).toLowerCase();
  return ok(
    PEOPLE.filter(
      (person) =>
        !search ||
        (person.fullName ?? '').toLowerCase().includes(search) ||
        person.phone.includes(search),
    ),
  );
};

const BASE: Record<string, FakeResponse | ((request: FakeRequest) => FakeResponse)> = {
  ...GEOGRAPHY,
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
  'GET /organizations/org-1/users': usersAnswer,
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

async function pickPerson(user: User, scope: HTMLElement, search: string, name: RegExp) {
  await user.click(within(scope).getByLabelText('Person'));
  await user.type(await screen.findByRole('combobox', { name: 'Name or phone number' }), search);
  await user.click(await screen.findByRole('option', { name }));
}

describe('school manager', () => {
  const NO_MANAGER = {
    'GET /schools/s-1': ok(school()),
    'GET /schools/s-1/manager': ok({ schoolId: 's-1', manager: null }),
    'GET /schools/s-1/manager/history': ok([]),
  };

  it('assigns a person linked to the organization, after choosing and confirming', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      ...NO_MANAGER,
      'GET /schools/s-1/manager': [
        ok({ schoolId: 's-1', manager: null }),
        ok({ schoolId: 's-1', manager: assignment({ source: 'ASSIGNMENT' }) }),
      ],
      'GET /schools/s-1/manager/history': [ok([]), ok([assignment({ source: 'ASSIGNMENT' })])],
      'PUT /schools/s-1/manager': ok({ ...assignment({ source: 'ASSIGNMENT' }), user: undefined }),
    });
    renderApp('/org/schools/s-1');

    const section = await screen.findByRole('region', { name: 'School manager' });
    await user.click(await within(section).findByRole('button', { name: 'Assign manager' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assign a school manager' });

    // Nothing chosen: nothing sent.
    await user.click(within(dialog).getByRole('button', { name: 'Assign manager' }));
    expect(await within(dialog).findByText('Choose the person to assign.')).toBeInTheDocument();
    expect(api.callsTo('PUT /schools/s-1/manager')).toHaveLength(0);

    await pickPerson(user, dialog, 'Mona', /Mona Adel Hassan/);
    expect(api.callsTo('GET /organizations/org-1/users').at(-1)?.params).toEqual({
      search: 'Mona',
    });
    expect(
      within(dialog).getByText('Mona Adel Hassan will become the manager of Al Noor School.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Assign manager' }));

    expect(
      await screen.findByText('Mona Adel Hassan is now the manager of Al Noor School.'),
    ).toBeInTheDocument();
    expect(api.callsTo('PUT /schools/s-1/manager')[0]?.body).toEqual({ userId: 'user-5' });
    // Current manager and history are reloaded from the API.
    expect(await within(section).findByText('Mona Adel Hassan')).toBeInTheDocument();
    expect(api.callsTo('GET /schools/s-1/manager')).toHaveLength(2);
    expect(api.callsTo('GET /schools/s-1/manager/history')).toHaveLength(2);
    expect(within(section).getByRole('button', { name: 'End assignment' })).toBeInTheDocument();
  });

  it('only searches the organization once a couple of characters are typed', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({ ...BASE, ...NO_MANAGER });
    renderApp('/org/schools/s-1');

    await user.click(await screen.findByRole('button', { name: 'Assign manager' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assign a school manager' });
    await user.click(within(dialog).getByLabelText('Person'));
    await user.type(await screen.findByRole('combobox', { name: 'Name or phone number' }), 'M');
    expect(
      await screen.findByText('Type at least 2 characters of a name or phone number.'),
    ).toBeInTheDocument();
    expect(api.callsTo('GET /organizations/org-1/users')).toHaveLength(0);
  });

  it('sends once while the API works, and shows its refusal', async () => {
    const user = userEvent.setup();
    storeSession();
    let answer: (response: FakeResponse) => void = () => undefined;
    const api = mockApi({
      ...BASE,
      ...NO_MANAGER,
      'PUT /schools/s-1/manager': () =>
        new Promise<FakeResponse>((resolve) => {
          answer = resolve;
        }),
    });
    renderApp('/org/schools/s-1');

    await user.click(await screen.findByRole('button', { name: 'Assign manager' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assign a school manager' });
    await pickPerson(user, dialog, 'Khaled', /Khaled Nour Saleh/);
    const submit = within(dialog).getByRole('button', { name: 'Assign manager' });
    await user.click(submit);
    await waitFor(() => expect(submit).toBeDisabled());
    await user.click(submit);
    expect(api.callsTo('PUT /schools/s-1/manager')).toHaveLength(1);

    answer(
      apiError(422, 'SCHOOL_MANAGER_NOT_ELIGIBLE', {
        message: 'This person cannot manage a school.',
      }),
    );
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Assign a school manager' })).toBeInTheDocument();
  });

  it('reloads the manager when someone else appointed one meanwhile', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...BASE,
      ...NO_MANAGER,
      'GET /schools/s-1/manager': [
        ok({ schoolId: 's-1', manager: null }),
        ok({ schoolId: 's-1', manager: assignment() }),
      ],
      'PUT /schools/s-1/manager': apiError(409, 'SCHOOL_ALREADY_HAS_MANAGER', {
        message: 'The school already has a manager.',
      }),
    });
    renderApp('/org/schools/s-1');

    await user.click(await screen.findByRole('button', { name: 'Assign manager' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assign a school manager' });
    await pickPerson(user, dialog, 'Khaled', /Khaled Nour Saleh/);
    await user.click(within(dialog).getByRole('button', { name: 'Assign manager' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    await waitFor(() => expect(api.callsTo('GET /schools/s-1/manager')).toHaveLength(2));
  });

  it('offers assignment only for an active school', async () => {
    storeSession();
    mockApi({
      ...BASE,
      'GET /schools/s-2': ok(
        school({ id: 's-2', name: 'Al Furqan School', status: 'PENDING', decidedAt: null }),
      ),
      'GET /schools/s-2/manager': ok({ schoolId: 's-2', manager: null }),
      'GET /schools/s-2/manager/history': ok([]),
    });
    renderApp('/org/schools/s-2');

    expect(
      await screen.findByText('A manager can be assigned once the school is active.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Assign manager' })).not.toBeInTheDocument();
  });

  it('ends the current assignment after confirmation, naming the manager', async () => {
    const user = userEvent.setup();
    storeSession();
    const ended = assignment({
      isActive: false,
      revokedAt: '2026-11-30T10:00:00.000Z',
      revokedBy: 'user-1',
    });
    const api = mockApi({
      ...BASE,
      'GET /schools/s-1': ok(school()),
      'GET /schools/s-1/manager': [
        ok({ schoolId: 's-1', manager: assignment() }),
        ok({ schoolId: 's-1', manager: null }),
      ],
      'GET /schools/s-1/manager/history': [ok([assignment()]), ok([ended])],
      'DELETE /schools/s-1/manager': ok({ ...ended, user: undefined }),
    });
    renderApp('/org/schools/s-1');

    const section = await screen.findByRole('region', { name: 'School manager' });
    await user.click(await within(section).findByRole('button', { name: 'End assignment' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: "End Mona Adel Hassan's assignment as manager of Al Noor School?",
    });
    expect(dialog).toHaveTextContent(/the account is not deleted/);
    await user.click(within(dialog).getByRole('button', { name: 'End assignment' }));

    expect(
      await screen.findByText('Mona Adel Hassan is no longer the manager of Al Noor School.'),
    ).toBeInTheDocument();
    expect(api.callsTo('DELETE /schools/s-1/manager')).toHaveLength(1);
    expect(
      await within(section).findByText('This school has no manager at the moment.'),
    ).toBeInTheDocument();
    // The ended assignment now reads as a previous manager.
    expect(within(section).getByRole('listitem')).toHaveTextContent('Mona Adel Hassan');
    expect(within(section).getByRole('button', { name: 'Assign manager' })).toBeInTheDocument();
  });

  it('shows the API’s refusal when ending fails', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...BASE,
      'GET /schools/s-1': ok(school()),
      'GET /schools/s-1/manager': ok({ schoolId: 's-1', manager: assignment() }),
      'GET /schools/s-1/manager/history': ok([assignment()]),
      'DELETE /schools/s-1/manager': apiError(403, 'ACCESS_DENIED', { message: 'Not allowed.' }),
    });
    renderApp('/org/schools/s-1');

    await user.click(await screen.findByRole('button', { name: 'End assignment' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'End assignment' }));
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
  });
});

describe('region managers', () => {
  const unitDetails = (
    id: string,
    name: string,
    type: string,
    path: { id: string; name: string }[],
  ) =>
    ok({
      id,
      code: null,
      name,
      divisionType: { id: `type-${type}`, code: type.toUpperCase(), name: type, pluralName: null },
      hasChildren: true,
      nextStep: 'SELECT_UNIT',
      isTerminal: false,
      latitude: null,
      longitude: null,
      country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
      path: path.map((part) => ({
        ...part,
        divisionType: {
          id: 'type-Governorate',
          code: 'GOVERNORATE',
          name: 'Governorate',
          pluralName: null,
        },
      })),
      status: 'ACTIVE',
    });

  const regionAssignment = (overrides: Record<string, unknown> = {}) => ({
    id: 'ra-1',
    userId: 'user-6',
    organizationId: 'org-1',
    administrativeUnitId: 'dist-1',
    assignedAt: '2026-06-01T09:00:00.000Z',
    assignedBy: 'user-1',
    revokedAt: null,
    revokedBy: null,
    active: true,
    ...overrides,
  });
  const ENDED = regionAssignment({
    id: 'ra-0',
    userId: 'user-5',
    administrativeUnitId: 'gov-2',
    assignedAt: '2026-02-01T09:00:00.000Z',
    revokedAt: '2026-05-01T09:00:00.000Z',
    revokedBy: 'user-1',
    active: false,
  });
  const page = (
    items: unknown[],
    meta: Partial<{ page: number; total: number; totalPages: number }> = {},
  ) =>
    ok(items, {
      page: meta.page ?? 1,
      pageSize: 20,
      total: meta.total ?? items.length,
      totalPages: meta.totalPages ?? (items.length ? 1 : 0),
    });

  const REGIONS = {
    ...BASE,
    'GET /administrative-units/dist-1': unitDetails('dist-1', 'Nasr City', 'District', [
      { id: 'gov-1', name: 'Cairo' },
    ]),
    'GET /administrative-units/gov-2': unitDetails('gov-2', 'Giza', 'Governorate', []),
    'GET /administrative-units/gov-1': unitDetails('gov-1', 'Cairo', 'Governorate', []),
    'GET /organizations/org-1/region-managers': page([regionAssignment()]),
    'GET /organizations/org-1/region-managers/history': ok([ENDED, regionAssignment()]),
  };

  it('lists who oversees which area, by name, and the ended assignments', async () => {
    storeSession();
    const api = mockApi(REGIONS);
    renderApp('/org/region-managers');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Region managers' }),
    ).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: 'Current assignments' });
    expect(await within(table).findByText('Khaled Nour Saleh')).toBeInTheDocument();
    expect(await within(table).findByText('Nasr City')).toBeInTheDocument();
    expect(within(table).getByText('Cairo')).toBeInTheDocument();
    expect(screen.getByText('1 assignment')).toBeInTheDocument();

    const history = screen.getByRole('region', { name: 'Ended assignments' });
    expect(await within(history).findByText('Mona Adel Hassan')).toBeInTheDocument();
    expect(await within(history).findByText('Giza')).toBeInTheDocument();
    expect(within(history).getAllByRole('listitem')).toHaveLength(1);

    expect(api.callsTo('GET /organizations/org-1/region-managers')[0]?.params).toEqual({
      page: '1',
      pageSize: '20',
      sort: 'name',
    });
    expect(screen.getByRole('link', { name: 'Region managers' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('says when there are none, and shows failures with a retry', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...REGIONS,
      'GET /organizations/org-1/region-managers': page([]),
      'GET /organizations/org-1/region-managers/history': [apiError(500, 'INTERNAL_ERROR'), ok([])],
    });
    renderApp('/org/region-managers');

    expect(await screen.findByText('No region managers yet')).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The history could not be loaded.');
    await user.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No assignment has ended yet.')).toBeInTheDocument();
  });

  it('assigns a person to an area, at the level chosen', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...REGIONS,
      'POST /organizations/org-1/region-managers': created(
        regionAssignment({ id: 'ra-2', userId: 'user-5', administrativeUnitId: 'gov-1' }),
      ),
    });
    renderApp('/org/region-managers');
    await screen.findByText('Khaled Nour Saleh');

    await user.click(screen.getByRole('button', { name: 'Assign a region manager' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assign a region manager' });

    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));
    expect(await within(dialog).findByText('Choose the person to assign.')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose the area.')).toBeInTheDocument();

    await pickPerson(user, dialog, 'Mona', /Mona Adel Hassan/);
    await user.click(within(dialog).getByLabelText('Governorate'));
    await user.click(await screen.findByRole('option', { name: /Cairo/ }));
    // A narrower level is offered, but optional.
    expect(await within(dialog).findByLabelText(/District/)).toBeInTheDocument();
    expect(
      within(dialog).getByText('Mona Adel Hassan will oversee Cairo and everything below it.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));

    expect(await screen.findByText('Mona Adel Hassan now oversees Cairo.')).toBeInTheDocument();
    expect(api.callsTo('POST /organizations/org-1/region-managers')[0]?.body).toEqual({
      userId: 'user-5',
      administrativeUnitId: 'gov-1',
    });
    await waitFor(() =>
      expect(api.callsTo('GET /organizations/org-1/region-managers')).toHaveLength(2),
    );
  });

  it('shows the API’s refusal of an overlapping area', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...REGIONS,
      'POST /organizations/org-1/region-managers': apiError(409, 'REGION_ASSIGNMENT_OVERLAP', {
        message: 'This person already oversees an overlapping area.',
      }),
    });
    renderApp('/org/region-managers');
    await screen.findByText('Khaled Nour Saleh');

    await user.click(screen.getByRole('button', { name: 'Assign a region manager' }));
    const dialog = await screen.findByRole('dialog', { name: 'Assign a region manager' });
    await pickPerson(user, dialog, 'Khaled', /Khaled Nour Saleh/);
    await user.click(within(dialog).getByLabelText('Governorate'));
    await user.click(await screen.findByRole('option', { name: /Cairo/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Assign' }));

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
  });

  it('ends an assignment after confirmation; it stays as history', async () => {
    const user = userEvent.setup();
    storeSession();
    const revoked = regionAssignment({
      active: false,
      revokedAt: '2026-11-30T10:00:00.000Z',
      revokedBy: 'user-1',
    });
    const api = mockApi({
      ...REGIONS,
      'GET /organizations/org-1/region-managers': [page([regionAssignment()]), page([])],
      'GET /organizations/org-1/region-managers/history': [
        ok([ENDED, regionAssignment()]),
        ok([ENDED, revoked]),
      ],
      'DELETE /organizations/org-1/region-managers/ra-1': ok(revoked),
    });
    renderApp('/org/region-managers');
    const table = await screen.findByRole('table', { name: 'Current assignments' });
    await within(table).findByText('Nasr City');

    await user.click(within(table).getByRole('button', { name: 'End' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: "End Khaled Nour Saleh's assignment for Nasr City?",
    });
    await user.click(within(dialog).getByRole('button', { name: 'End assignment' }));

    expect(
      await screen.findByText('Khaled Nour Saleh no longer oversees Nasr City.'),
    ).toBeInTheDocument();
    expect(api.callsTo('DELETE /organizations/org-1/region-managers/ra-1')).toHaveLength(1);
    expect(await screen.findByText('No region managers yet')).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'Ended assignments' });
    await waitFor(() => expect(within(history).getAllByRole('listitem')).toHaveLength(2));
  });

  it('reads in Arabic, right to left', async () => {
    await changeLanguage('ar');
    storeSession();
    mockApi(REGIONS);
    renderApp('/org/region-managers');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'مديرو المناطق' }),
    ).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('dir', 'rtl');
    expect(screen.getByRole('button', { name: 'تكليف مدير منطقة' })).toBeInTheDocument();
  });
});
