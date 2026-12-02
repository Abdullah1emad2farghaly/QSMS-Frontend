/**
 * Public reference data (Swagger tags "Administrative Geography" and
 * "Organizations" → `GET /organizations/lookup`).
 *
 * Geography uses the administrative module ("Module 41": `/countries`,
 * `/administrative-units`) because both registration requests require
 * `administrativeUnitId` = the last formal unit (`nextStep = ENTER_LOCALITY`).
 * The older `/geography/*` endpoints return governorates, which neither request accepts.
 */

/** `AdminGeoCountry` */
export interface AdminCountry {
  id: string;
  iso2: string;
  iso3: string;
  name: string;
  nativeName: string | null;
  phoneCode: string | null;
  defaultLocale: string;
  currencyCode: string | null;
}

/** `AdminGeoTypeSummary`: the REAL division type (governorate, markaz, …), localized. */
export interface DivisionTypeSummary {
  id: string;
  code: string;
  name: string;
  pluralName: string | null;
}

export type AdministrativeNextStep = 'SELECT_UNIT' | 'ENTER_LOCALITY';

/** `AdminGeoUnit` */
export interface AdministrativeUnit {
  id: string;
  code: string | null;
  name: string;
  divisionType: DivisionTypeSummary;
  hasChildren: boolean;
  /** After choosing this unit: keep selecting child units, or type the locality. */
  nextStep: AdministrativeNextStep;
  isTerminal: boolean;
  latitude: number | null;
  longitude: number | null;
}

/** `AdminGeoChildType` */
export interface AdministrativeChildType extends DivisionTypeSummary {
  /** `true` when units of this type really exist here (not just allowed by rules). */
  hasUnits: boolean;
}

/** `AdminGeoUnitList` / `AdminGeoChildrenList` (the `parent` field is not used). */
export interface AdministrativeUnitList {
  items: AdministrativeUnit[];
  childTypes: AdministrativeChildType[];
}

/** `AdminGeoUnitDetails` (subset used by the client). */
export interface AdministrativeUnitDetails extends AdministrativeUnit {
  country: { id: string; iso2: string; name: string };
  path: { id: string; name: string; divisionType: DivisionTypeSummary }[];
  status: 'ACTIVE' | 'INACTIVE';
}

/** Item of `GET /organizations/lookup`: organizations that may receive school submissions. */
export interface OrganizationLookupItem {
  id: string;
  name: string;
}
