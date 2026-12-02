import { useMemo } from 'react';

import { useOrganizationUsers, type OrganizationUser } from '@/features/organizations';
import { useAdministrativeUnits } from '@/features/reference-data';

import type { RegionManagerAssignment } from '../types/region-manager.types';

export interface AreaLabel {
  name: string;
  /** Ancestors, root first (e.g. the governorate of a district). */
  parents: string[];
}

/**
 * Names for assignments, which the API returns as ids: the people from the
 * organization's accounts (`GET /organizations/{id}/users`, ACTIVE accounts
 * only) and the areas from `GET /administrative-units/{id}`. A missing name
 * stays missing (`undefined`) rather than being guessed.
 */
export interface AssignmentLabels {
  person: (userId: string) => OrganizationUser | undefined;
  peopleLoading: boolean;
  area: (unitId: string) => AreaLabel | null;
  areaLoading: (unitId: string) => boolean;
}

export function useAssignmentLabels(
  assignments: readonly RegionManagerAssignment[],
): AssignmentLabels {
  const users = useOrganizationUsers('');
  const unitIds = useMemo(
    () => [...new Set(assignments.map((assignment) => assignment.administrativeUnitId))],
    [assignments],
  );
  const units = useAdministrativeUnits(unitIds);

  const people = useMemo(
    () => new Map<string, OrganizationUser>((users.data ?? []).map((user) => [user.id, user])),
    [users.data],
  );

  const areas = new Map<string, AreaLabel | null>();
  unitIds.forEach((unitId, index) => {
    const unit = units[index]?.data;
    if (!unit) {
      areas.set(unitId, null);
      return;
    }
    const path = unit.path.map((part) => part.name);
    const parents = unit.path.at(-1)?.id === unit.id ? path.slice(0, -1) : path;
    areas.set(unitId, { name: unit.name, parents });
  });

  return {
    person: (userId: string) => people.get(userId),
    peopleLoading: users.isPending,
    area: (unitId: string) => areas.get(unitId) ?? null,
    areaLoading: (unitId: string) => units[unitIds.indexOf(unitId)]?.isPending ?? false,
  };
}
