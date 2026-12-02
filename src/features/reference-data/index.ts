/**
 * Public API of the "reference-data" feature: read-only public lookups
 * (administrative geography, organization lookup) shared by other features.
 */
export {
  useAdministrativeUnits,
  useChildUnits,
  useCountries,
  useOrganizationLookup,
  useRootUnits,
} from './hooks/useReferenceData';
export type {
  AdminCountry,
  AdministrativeChildType,
  AdministrativeNextStep,
  AdministrativeUnit,
  AdministrativeUnitDetails,
  AdministrativeUnitList,
  DivisionTypeSummary,
  OrganizationLookupItem,
} from './types/reference-data.types';
