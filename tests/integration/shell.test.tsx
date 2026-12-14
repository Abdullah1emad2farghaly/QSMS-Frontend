import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';
import type { AuthTokens } from '@/features/auth/types/auth.types';

import { entity, roleResult, storeSession, tokens } from '../setup/auth-fixtures';
import { dashboardRoutes, NO_DASHBOARD_DATA } from '../setup/dashboard-fixtures';
import { apiError, mockApi, ok } from '../setup/fake-api';
import { teacherDashboardApi } from '../setup/teacher-fixtures';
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

/** An Organization Manager session acting in ORG_1, managing `entities`. */
function managerTokens(entities = [ORG_1, ORG_2], overrides: Partial<AuthTokens> = {}): AuthTokens {
  return tokens({
    roles: ['ORGANIZATION_MANAGER', 'TEACHER'],
    activeRole: 'ORGANIZATION_MANAGER',
    entityKind: 'ORGANIZATION',
    availableEntities: entities,
    activeEntity: ORG_1,
    autoSelected: entities.length === 1,
    ...overrides,
  });
}

const COMMON = {
  'GET /countries': ok({ items: [] }),
  'GET /organizations/org-1': ok(organization('org-1', 'Al Huda Foundation')),
  'GET /organizations/org-2': ok(organization('org-2', 'Al Noor Foundation')),
  // Switching sends the user to the new organization's dashboard (/org).
  ...dashboardRoutes('org-1', NO_DASHBOARD_DATA),
  ...dashboardRoutes('org-2', NO_DASHBOARD_DATA),
};

function renderApp(path: string) {
  initAuth();
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] });
  renderWithProviders(<RouterProvider router={router} />);
  return router;
}

function renderAppAfterMock(entities: AuthTokens['availableEntities']) {
  mockApi({ ...COMMON, 'POST /auth/refresh': ok(managerTokens(entities)) });
  return renderApp('/org');
}

async function openSwitcher(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /Change role or workspace/ }));
  return screen.findByRole('dialog', { name: 'Role and workspace' });
}

describe('organization manager shell', () => {
  it('lands an Organization Manager on the dashboard of the active organization, inside the shell', async () => {
    storeSession();
    const api = mockApi({ ...COMMON, 'POST /auth/refresh': ok(managerTokens([ORG_1])) });
    const router = renderApp('/');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Huda Foundation' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/org');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    await waitFor(() => expect(api.callsTo('GET /organizations/org-1/dashboard')).toHaveLength(1));
    expect(api.callsTo('GET /organizations/org-1/dashboard')[0]?.authorization).toMatch(/^Bearer /);
  });

  it('switches organization through the backend and never shows the previous one', async () => {
    const user = userEvent.setup();
    storeSession();
    const api = mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(managerTokens()),
      'POST /auth/switch-entity': ok(
        roleResult({
          roles: ['ORGANIZATION_MANAGER', 'TEACHER'],
          activeRole: 'ORGANIZATION_MANAGER',
          entityKind: 'ORGANIZATION',
          availableEntities: [ORG_1, ORG_2],
          activeEntity: ORG_2,
        }),
      ),
    });
    renderApp('/org/organization');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Huda Foundation' }),
    ).toBeInTheDocument();

    const switcher = await openSwitcher(user);
    // Roles and organizations are two separate lists.
    expect(within(switcher).getByText('Your roles')).toBeInTheDocument();
    expect(
      within(switcher).getByText('Organizations for Organization manager'),
    ).toBeInTheDocument();
    await user.click(within(switcher).getByRole('button', { name: 'Al Noor Foundation' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Al Noor Foundation' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Al Huda Foundation')).not.toBeInTheDocument();
    expect(
      await screen.findByText('You are now working in Al Noor Foundation.'),
    ).toBeInTheDocument();
    expect(api.callsTo('POST /auth/switch-entity')[0]?.body).toEqual({ entityId: 'org-2' });
    expect(api.callsTo('GET /organizations/org-2')).toHaveLength(1);
  });

  it('switches role through the backend and lands on the new role home', async () => {
    const user = userEvent.setup();
    storeSession();
    const school = entity('SCHOOL', 'school-1', 'org-1', 'Al Noor School');
    const api = mockApi({
      // The Teacher area's dashboard (Teacher phase 1) is the new role's home.
      ...teacherDashboardApi(),
      ...COMMON,
      'POST /auth/refresh': ok(managerTokens()),
      'POST /auth/switch-role': ok(
        roleResult({
          roles: ['ORGANIZATION_MANAGER', 'TEACHER'],
          activeRole: 'TEACHER',
          entityKind: 'SCHOOL',
          availableEntities: [school],
          activeEntity: school,
          autoSelected: true,
        }),
      ),
      'GET /organizations/lookup': ok([{ id: 'org-1', name: 'Al Huda Foundation' }], {
        page: 1,
        pageSize: 100,
        total: 1,
        totalPages: 1,
      }),
    });
    const router = renderApp('/org/organization');
    await screen.findByRole('heading', { level: 1, name: 'Al Huda Foundation' });

    const switcher = await openSwitcher(user);
    await user.click(within(switcher).getByRole('button', { name: 'Teacher' }));

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Khaled Ahmed Hassan' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/teacher');
    expect(api.callsTo('POST /auth/switch-role')[0]?.body).toEqual({ role: 'TEACHER' });
  });

  it('keeps the current context when the backend refuses a switch', async () => {
    const user = userEvent.setup();
    storeSession();
    mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(managerTokens()),
      'POST /auth/switch-role': apiError(403, 'ROLE_NOT_ASSIGNED'),
    });
    renderApp('/org/organization');
    await screen.findByRole('heading', { level: 1, name: 'Al Huda Foundation' });

    const switcher = await openSwitcher(user);
    await user.click(within(switcher).getByRole('button', { name: 'Teacher' }));

    expect(
      await within(switcher).findByText('This role is no longer assigned to your account.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Al Huda Foundation' }),
    ).toBeInTheDocument();
  });

  it('opens the navigation drawer and closes it after navigating', async () => {
    const user = userEvent.setup();
    storeSession();
    const router = renderAppAfterMock([ORG_1]);
    await screen.findByRole('heading', { level: 1, name: 'Al Huda Foundation' });

    await user.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const drawer = await screen.findByRole('dialog', { name: 'Navigation menu' });
    await user.click(within(drawer).getByRole('link', { name: 'Organization profile' }));

    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Navigation menu' })).not.toBeInTheDocument(),
    );
    // The profile keeps its own page.
    expect(await screen.findByText('ORG-000001')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/org/organization');
  });
});

describe('access control', () => {
  it('blocks another role from the organization area and offers the switch when the role is held', async () => {
    storeSession({
      roles: ['TEACHER', 'ORGANIZATION_MANAGER'],
      activeRole: 'TEACHER',
      entityKind: null,
    });
    mockApi({
      'POST /auth/refresh': ok(
        tokens({ roles: ['TEACHER', 'ORGANIZATION_MANAGER'], activeRole: 'TEACHER' }),
      ),
    });
    renderApp('/org/organization');

    expect(
      await screen.findByRole('heading', { name: 'This area belongs to another role' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Switch to Organization manager' })).toHaveAttribute(
      'href',
      '/select-context?step=role&redirect=%2Forg%2Forganization',
    );
  });

  it('sends a signed-out visitor to sign in', async () => {
    mockApi({});
    const router = renderApp('/org/organization');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.search).toBe('?redirect=%2Forg%2Forganization');
  });

  it('explains when the active organization is no longer available', async () => {
    storeSession();
    mockApi({
      ...COMMON,
      'POST /auth/refresh': ok(managerTokens([ORG_1])),
      'GET /organizations/org-1': apiError(403, 'ACCESS_DENIED'),
    });
    renderApp('/org/organization');

    expect(
      await screen.findByRole('heading', {
        name: 'This organization is no longer available to you',
      }),
    ).toBeInTheDocument();
  });
});
