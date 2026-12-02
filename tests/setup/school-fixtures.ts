import { ok, type FakeResponse } from './fake-api';

/*
 * Schools, managers and geography shaped like the Swagger schemas
 * (School, CurrentSchoolManager, SchoolManagerView, AdministrativeUnitList).
 * Test data only.
 */

const divisionType = (name: string) => ({
  id: `type-${name}`,
  code: name.toUpperCase(),
  name,
  pluralName: null,
});

export function school(overrides: Record<string, unknown> = {}) {
  return {
    id: 's-1',
    code: 'SC-000001',
    name: 'Al Noor School',
    status: 'ACTIVE',
    organizationId: 'org-1',
    countryId: 'eg',
    villageName: 'Ezbet El Nakhl',
    gps: { latitude: 30.0444, longitude: 31.2357, accuracyMeters: 8 },
    administrativeUnitId: 'dist-1',
    administrativeUnit: {
      id: 'dist-1',
      name: 'Nasr City',
      divisionType: divisionType('District'),
      country: { id: 'eg', iso2: 'EG', name: 'Egypt' },
      path: [{ id: 'gov-1', name: 'Cairo', divisionType: divisionType('Governorate') }],
    },
    createdBy: 'user-1',
    applicantUserId: null,
    applicantName: null,
    decidedBy: 'user-1',
    decidedAt: '2026-02-01T09:00:00.000Z',
    rejectionReason: null,
    createdAt: '2026-01-20T09:00:00.000Z',
    updatedAt: '2026-02-01T09:00:00.000Z',
    ...overrides,
  };
}

export function schoolPage(
  items: unknown[],
  meta: Partial<{ page: number; total: number; totalPages: number }> = {},
) {
  const total = meta.total ?? items.length;
  return ok(items, {
    page: meta.page ?? 1,
    pageSize: 20,
    total,
    totalPages: meta.totalPages ?? (total === 0 ? 0 : 1),
  });
}

export function assignment(overrides: Record<string, unknown> = {}) {
  return {
    id: 'assign-1',
    schoolId: 's-1',
    userId: 'user-5',
    source: 'APPROVAL',
    assignedAt: '2026-02-01T09:00:00.000Z',
    assignedBy: 'user-1',
    revokedAt: null,
    revokedBy: null,
    isActive: true,
    user: { id: 'user-5', fullName: 'Mona Adel Hassan', phone: '+201001112223', isActive: true },
    ...overrides,
  };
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
  divisionType: divisionType(type),
  hasChildren: nextStep === 'SELECT_UNIT',
  nextStep,
  isTerminal: nextStep === 'ENTER_LOCALITY',
  latitude: null,
  longitude: null,
});

const childType = (name: string) => ({ ...divisionType(name), hasUnits: true });

/** Egypt → Cairo / Giza (governorates) → Nasr City / Dokki (districts, last formal level). */
export const GEOGRAPHY: Record<string, FakeResponse> = {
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
    items: [
      unit('gov-1', 'Cairo', 'Governorate', 'SELECT_UNIT'),
      unit('gov-2', 'Giza', 'Governorate', 'SELECT_UNIT'),
    ],
    childTypes: [childType('Governorate')],
  }),
  'GET /administrative-units/gov-1/children': ok({
    parent: { id: 'gov-1', name: 'Cairo', divisionType: divisionType('Governorate') },
    items: [unit('dist-1', 'Nasr City', 'District', 'ENTER_LOCALITY')],
    childTypes: [childType('District')],
  }),
  'GET /administrative-units/gov-2/children': ok({
    parent: { id: 'gov-2', name: 'Giza', divisionType: divisionType('Governorate') },
    items: [unit('dist-2', 'Dokki', 'District', 'ENTER_LOCALITY')],
    childTypes: [childType('District')],
  }),
};
