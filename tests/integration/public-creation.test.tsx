import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { routeConfig } from '@/app/router/route-config';
import { initAuth } from '@/features/auth';

import { storeSession, tokens } from '../setup/auth-fixtures';
import { apiError, created, mockApi, ok, type FakeResponse } from '../setup/fake-api';
import { renderWithProviders } from '../setup/test-utils';

type User = ReturnType<typeof userEvent.setup>;

function renderApp(path: string) {
  initAuth();
  renderWithProviders(
    <RouterProvider router={createMemoryRouter(routeConfig, { initialEntries: [path] })} />,
  );
}

const unit = (
  id: string,
  name: string,
  type: string,
  nextStep: 'SELECT_UNIT' | 'ENTER_LOCALITY',
) => ({
  id,
  code: null,
  name,
  divisionType: { id: `type-${type}`, code: type.toUpperCase(), name: type, pluralName: null },
  hasChildren: nextStep === 'SELECT_UNIT',
  nextStep,
  isTerminal: nextStep === 'ENTER_LOCALITY',
  latitude: null,
  longitude: null,
});

const childType = (name: string) => ({
  id: `type-${name}`,
  code: name.toUpperCase(),
  name,
  pluralName: null,
  hasUnits: true,
});

/** Egypt → Cairo (governorate) → Nasr City (district, last formal level). */
const GEOGRAPHY: Record<string, FakeResponse> = {
  'GET /countries': ok({
    items: [
      {
        id: 'eg',
        iso2: 'EG',
        iso3: 'EGY',
        name: 'Egypt',
        nativeName: 'مصر',
        phoneCode: '+20',
        defaultLocale: 'ar',
        currencyCode: 'EGP',
      },
    ],
  }),
  'GET /countries/eg/administrative-units': ok({
    items: [unit('gov-1', 'Cairo', 'Governorate', 'SELECT_UNIT')],
    childTypes: [childType('Governorate')],
  }),
  'GET /administrative-units/gov-1/children': ok({
    parent: {
      id: 'gov-1',
      name: 'Cairo',
      divisionType: { id: 'type-Governorate', code: 'G', name: 'Governorate', pluralName: null },
    },
    items: [unit('dist-1', 'Nasr City', 'District', 'ENTER_LOCALITY')],
    childTypes: [childType('District')],
  }),
};

const LOOKUP = ok([{ id: 'org-1', name: 'Al Huda Foundation' }], {
  page: 1,
  pageSize: 100,
  total: 1,
  totalPages: 1,
});

async function choose(user: User, label: string, option: RegExp) {
  await user.click(await screen.findByLabelText(label));
  await user.click(await screen.findByRole('option', { name: option }));
}

async function fillGuestApplicant(user: User) {
  await user.type(await screen.findByLabelText('Full name'), 'Ahmed Ali');
  await user.type(screen.getByLabelText('Phone number'), '01001234567');
  await user.type(screen.getByLabelText('Password'), 'abcd');
  await user.type(screen.getByLabelText('Confirm password'), 'abcd');
  await user.click(screen.getByRole('button', { name: 'Continue' }));
}

async function fillAddress(user: User) {
  await choose(user, 'Country', /Egypt/);
  await choose(user, 'Governorate', /Cairo/);
  await choose(user, 'District', /Nasr City/);
  await user.type(await screen.findByLabelText(/Village or neighborhood/), 'Ezbet El Nakhl');
}

describe('organization registration', () => {
  it('registers a signed-out applicant: account and organization in one request', async () => {
    const user = userEvent.setup();
    const api = mockApi({
      ...GEOGRAPHY,
      'POST /organizations': created({
        organization: {
          id: 'org-9',
          code: 'ORG-000009',
          name: 'Al Huda Foundation',
          status: 'ACTIVE',
          countryId: 'eg',
          address: { administrativeUnitId: 'dist-1', villageName: 'Ezbet El Nakhl' },
          createdAt: '2026-11-30T10:00:00.000Z',
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
        applicant: { userId: 'user-9', accountCreated: true },
      }),
    });
    renderApp('/register/organization');

    await fillGuestApplicant(user);
    await user.type(await screen.findByLabelText('Organization name'), 'Al Huda Foundation');
    await fillAddress(user);
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('heading', { name: 'Review' })).toBeInTheDocument();
    expect(screen.getByText('Nasr City')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Register organization' }));

    expect(
      await screen.findByRole('heading', { name: 'Your organization is registered' }),
    ).toBeInTheDocument();
    expect(screen.getByText('ORG-000009')).toBeInTheDocument();
    const [request] = api.callsTo('POST /organizations');
    expect(request?.authorization).toBeNull();
    expect(request?.body).toEqual({
      applicant: { name: 'Ahmed Ali', phone: '01001234567', password: 'abcd' },
      organization: {
        name: 'Al Huda Foundation',
        administrativeUnitId: 'dist-1',
        villageName: 'Ezbet El Nakhl',
      },
    });
  });

  it('registers for a signed-in applicant without a password, then reloads their roles', async () => {
    const user = userEvent.setup();
    const stored = storeSession();
    const api = mockApi({
      ...GEOGRAPHY,
      'POST /auth/refresh': [
        ok(tokens()),
        ok(tokens({ roles: ['MAIN_ADMIN', 'ORGANIZATION_MANAGER'] })),
      ],
      'POST /organizations': created({
        organization: {
          id: 'org-9',
          code: 'ORG-000009',
          name: 'Al Huda Foundation',
          status: 'ACTIVE',
          countryId: 'eg',
          address: { administrativeUnitId: 'dist-1', villageName: null },
          createdAt: '2026-11-30T10:00:00.000Z',
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
        applicant: { userId: stored.user.id, accountCreated: false },
      }),
    });
    renderApp('/register/organization');

    expect(await screen.findByLabelText('Phone number')).toHaveValue(stored.user.phone);
    expect(screen.getByLabelText('Phone number')).toHaveAttribute('readonly');
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Full name'), 'Ahmed Ali');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.type(await screen.findByLabelText('Organization name'), 'Al Huda Foundation');
    await choose(user, 'Country', /Egypt/);
    await choose(user, 'Governorate', /Cairo/);
    await choose(user, 'District', /Nasr City/);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Register organization' }));

    expect(
      await screen.findByRole('link', { name: 'Switch to organization manager' }),
    ).toBeInTheDocument();
    const [request] = api.callsTo('POST /organizations');
    expect(request?.authorization).toMatch(/^Bearer /);
    expect(request?.body).toMatchObject({
      applicant: { name: 'Ahmed Ali', phone: stored.user.phone },
    });
    expect((request?.body as { applicant: Record<string, unknown> }).applicant).not.toHaveProperty(
      'password',
    );
    await waitFor(() => expect(api.callsTo('POST /auth/refresh')).toHaveLength(2));
  });

  it('blocks the next step until required fields are valid', async () => {
    const user = userEvent.setup();
    const api = mockApi(GEOGRAPHY);
    renderApp('/register/organization');

    await user.click(await screen.findByRole('button', { name: 'Continue' }));

    expect((await screen.findAllByText('This field is required.')).length).toBeGreaterThan(0);
    expect(screen.getByText('Use 4 to 12 characters.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Your details' })).toBeInTheDocument();
    expect(api.callsTo('POST /organizations')).toHaveLength(0);
  });

  it('returns to the field the API rejected (duplicate name)', async () => {
    const user = userEvent.setup();
    mockApi({
      ...GEOGRAPHY,
      'POST /organizations': apiError(409, 'ORGANIZATION_NAME_ALREADY_EXISTS'),
    });
    renderApp('/register/organization');

    await fillGuestApplicant(user);
    await user.type(await screen.findByLabelText('Organization name'), 'Al Huda Foundation');
    await fillAddress(user);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Register organization' }));

    expect(
      await screen.findByText('An organization with this name already exists.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Organization' })).toBeInTheDocument();
    expect(screen.getByLabelText('Organization name')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows the rate limit with its wait time', async () => {
    const user = userEvent.setup();
    mockApi({
      ...GEOGRAPHY,
      'POST /organizations': apiError(429, 'RATE_LIMITED', { headers: { 'retry-after': '120' } }),
    });
    renderApp('/register/organization');

    await fillGuestApplicant(user);
    await user.type(await screen.findByLabelText('Organization name'), 'Al Huda Foundation');
    await fillAddress(user);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Register organization' }));

    expect(
      await screen.findByText('Too many attempts. Try again in 120 seconds.'),
    ).toBeInTheDocument();
  });
});

describe('school submission', () => {
  let coords = { latitude: 30.0444, longitude: 31.2357, accuracy: 8 };

  beforeEach(() => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) =>
          success({ coords, timestamp: Date.now() } as unknown as GeolocationPosition),
      },
    });
  });

  afterEach(() => {
    coords = { latitude: 30.0444, longitude: 31.2357, accuracy: 8 };
  });

  async function fillSchoolSteps(user: User) {
    await fillGuestApplicant(user);
    await choose(user, 'Organization', /Al Huda Foundation/);
    await user.type(screen.getByLabelText('School name'), 'Al Noor School');
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await fillAddress(user);
    await user.click(screen.getByRole('button', { name: 'Use my current location' }));
  }

  it('submits a PENDING request and says no access is granted before approval', async () => {
    const user = userEvent.setup();
    const api = mockApi({
      ...GEOGRAPHY,
      'GET /organizations/lookup': LOOKUP,
      'POST /schools/submissions': created({
        school: {
          id: 'school-9',
          code: 'SC-000009',
          name: 'Al Noor School',
          status: 'PENDING',
          organizationId: 'org-1',
          countryId: 'eg',
          villageName: 'Ezbet El Nakhl',
          gps: { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 },
          administrativeUnitId: 'dist-1',
          createdBy: 'user-9',
          applicantUserId: 'user-9',
          applicantName: 'Ahmed Ali',
          decidedBy: null,
          decidedAt: null,
          rejectionReason: null,
          createdAt: '2026-11-30T10:00:00.000Z',
          updatedAt: '2026-11-30T10:00:00.000Z',
        },
        applicant: { userId: 'user-9', accountCreated: true },
      }),
    });
    renderApp('/register/school');

    await fillSchoolSteps(user);
    expect(await screen.findByText('Accuracy: about 8 m')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await user.click(await screen.findByRole('button', { name: 'Submit request' }));

    expect(
      await screen.findByRole('heading', { name: 'Your request was submitted' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Awaiting approval')).toBeInTheDocument();
    expect(screen.getByText(/no access is granted/)).toBeInTheDocument();
    expect(api.callsTo('POST /schools/submissions')[0]?.body).toEqual({
      applicant: { name: 'Ahmed Ali', phone: '01001234567', password: 'abcd' },
      organizationId: 'org-1',
      school: {
        name: 'Al Noor School',
        countryId: 'eg',
        administrativeUnitId: 'dist-1',
        villageName: 'Ezbet El Nakhl',
        gps: { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 },
      },
    });
  });

  it('refuses a GPS reading coarser than 20 m', async () => {
    const user = userEvent.setup();
    coords = { latitude: 30.0444, longitude: 31.2357, accuracy: 45 };
    const api = mockApi({ ...GEOGRAPHY, 'GET /organizations/lookup': LOOKUP });
    renderApp('/register/school');

    await fillSchoolSteps(user);
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByText(/This reading isn’t precise enough/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Location' })).toBeInTheDocument();
    expect(api.callsTo('POST /schools/submissions')).toHaveLength(0);
  });

  it('shows an empty state when no organization accepts schools', async () => {
    const user = userEvent.setup();
    mockApi({
      ...GEOGRAPHY,
      'GET /organizations/lookup': ok([], { page: 1, pageSize: 100, total: 0, totalPages: 0 }),
    });
    renderApp('/register/school');

    await fillGuestApplicant(user);
    await user.click(await screen.findByLabelText('Organization'));

    expect(
      await screen.findByText('No organization is accepting schools right now.'),
    ).toBeInTheDocument();
  });
});
