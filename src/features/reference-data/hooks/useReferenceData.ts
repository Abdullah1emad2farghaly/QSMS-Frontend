import { useQueries, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { STALE_TIME } from '@/lib/query';

import { referenceDataApi } from '../api/reference-data.api';
import { referenceDataKeys } from '../constants/query-keys';

/*
 * Geography names are localized by the API from `Accept-Language`, so the
 * language is part of every geography query key: switching language refetches.
 */

export function useCountries() {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return useQuery({
    queryKey: referenceDataKeys.countries(language),
    queryFn: referenceDataApi.listCountries,
    staleTime: STALE_TIME.long,
  });
}

/** Root units of a country; disabled until a country is chosen. */
export function useRootUnits(countryId: string | null) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return useQuery({
    queryKey: referenceDataKeys.rootUnits(countryId ?? '', language),
    queryFn: () => referenceDataApi.listRootUnits(countryId ?? ''),
    enabled: Boolean(countryId),
    staleTime: STALE_TIME.long,
  });
}

/** Direct children of a unit; disabled until a parent is chosen. */
export function useChildUnits(unitId: string | null) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return useQuery({
    queryKey: referenceDataKeys.childUnits(unitId ?? '', language),
    queryFn: () => referenceDataApi.listChildUnits(unitId ?? ''),
    enabled: Boolean(unitId),
    staleTime: STALE_TIME.long,
  });
}

/** Organizations that accept school submissions (`{ id, name }` only). */
export function useOrganizationLookup(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: referenceDataKeys.organizations(),
    queryFn: referenceDataApi.listOrganizations,
    staleTime: STALE_TIME.long,
    enabled: options.enabled ?? true,
  });
}

/** Details of several units at once (e.g. the areas of Region Manager assignments). */
export function useAdministrativeUnits(unitIds: readonly string[]) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return useQueries({
    queries: unitIds.map((unitId) => ({
      queryKey: referenceDataKeys.unit(unitId, language),
      queryFn: () => referenceDataApi.getUnit(unitId),
      staleTime: STALE_TIME.long,
    })),
  });
}
