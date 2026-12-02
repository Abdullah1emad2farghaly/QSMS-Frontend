import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useAdministrativeUnits, useOrganizationLookup } from '@/features/reference-data';

import type { AvailableEntity } from '../types/auth.types';

export interface EntityLabel {
  title: string;
  subtitle: string;
}

/** Short, human-checkable reference for an entity whose name is unavailable. */
function shortReference(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

/**
 * Human-readable labels for `availableEntities` / `activeEntity`.
 *
 * Since API 0.72.1 every entity carries its own `name`, which is used as the
 * title. Public lookups remain only as a fallback for the rare `name: null`
 * and to name an entity's organization in the subtitle:
 * - organizations → `GET /organizations/lookup`;
 * - region assignments without a name → `GET /administrative-units/{id}`.
 */
export function useEntityLabels(entities: readonly AvailableEntity[]) {
  const { t } = useTranslation('auth');

  const needsOrganizations = entities.some(
    (entity) =>
      (entity.kind === 'ORGANIZATION' && entity.name === null) ||
      (entity.kind !== 'ORGANIZATION' && entity.organizationId !== null),
  );
  const unitIds = useMemo(
    () =>
      Array.from(
        new Set(
          entities
            .filter((entity) => entity.kind === 'REGION_ASSIGNMENT' && entity.name === null)
            .map((entity) => entity.administrativeUnitId)
            .filter((id): id is string => id !== null),
        ),
      ),
    [entities],
  );

  const organizations = useOrganizationLookup({ enabled: needsOrganizations });
  const units = useAdministrativeUnits(unitIds);

  const organizationNames = useMemo(
    () => new Map((organizations.data ?? []).map((item) => [item.id, item.name])),
    [organizations.data],
  );
  const unitNames = new Map(
    units.flatMap((query) => (query.data ? [[query.data.id, query.data.name] as const] : [])),
  );

  const isLoading = organizations.isLoading || units.some((query) => query.isLoading);

  function label(entity: AvailableEntity): EntityLabel {
    const organizationName = entity.organizationId
      ? organizationNames.get(entity.organizationId)
      : undefined;
    const inOrganization = (fallback: string) =>
      organizationName ? t('entity.inOrganization', { name: organizationName }) : fallback;

    switch (entity.kind) {
      case 'ORGANIZATION':
        return {
          title:
            entity.name ??
            organizationNames.get(entity.id) ??
            t('entity.organizationFallback', { ref: shortReference(entity.id) }),
          subtitle: t('entityKinds.ORGANIZATION'),
        };
      case 'SCHOOL':
        return {
          title: entity.name ?? t('entity.schoolTitle', { ref: shortReference(entity.id) }),
          subtitle: inOrganization(t('entityKinds.SCHOOL')),
        };
      case 'REGION_ASSIGNMENT': {
        const unitName = entity.administrativeUnitId
          ? unitNames.get(entity.administrativeUnitId)
          : undefined;
        return {
          title:
            entity.name ??
            unitName ??
            t('entity.regionFallback', { ref: shortReference(entity.id) }),
          subtitle: inOrganization(t('entityKinds.REGION_ASSIGNMENT')),
        };
      }
    }
  }

  return { label, isLoading };
}
