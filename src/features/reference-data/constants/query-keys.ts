export const referenceDataKeys = {
  all: ['reference-data'] as const,
  countries: (language: string) => ['reference-data', 'countries', language] as const,
  rootUnits: (countryId: string, language: string) =>
    ['reference-data', 'units', 'root', countryId, language] as const,
  childUnits: (unitId: string, language: string) =>
    ['reference-data', 'units', 'children', unitId, language] as const,
  unit: (unitId: string, language: string) =>
    ['reference-data', 'units', 'detail', unitId, language] as const,
  organizations: () => ['reference-data', 'organizations', 'lookup'] as const,
};
