import { useTranslation } from 'react-i18next';

import { Skeleton } from '@/components/ui';
import type { OrganizationUser } from '@/features/organizations';

import { useLabels } from '../hooks/assignment-labels-context';
import type { AreaLabel } from '../hooks/useAssignmentLabels';

/** The manager of an assignment: name and phone, or why they are not named. */
export function PersonCell({
  person,
  loading,
}: {
  person: OrganizationUser | undefined;
  loading: boolean;
}) {
  const { t } = useTranslation('managers');
  if (person) {
    return (
      <div className="min-w-0">
        <p className="font-medium break-words">{person.fullName ?? t('noName')}</p>
        <bdi dir="ltr" className="block text-xs text-muted-foreground tabular-nums">
          {person.phone}
        </bdi>
      </div>
    );
  }
  if (loading) return <Skeleton className="h-4 w-32" />;
  return <span className="text-muted-foreground">{t('accountNotListed')}</span>;
}

/** The managed area: its name, then the areas above it. */
export function AreaCell({ area, loading }: { area: AreaLabel | null; loading: boolean }) {
  const { t } = useTranslation('managers');
  if (area) {
    return (
      <div className="min-w-0">
        <p className="break-words">{area.name}</p>
        {area.parents.length > 0 ? (
          <p className="text-xs text-muted-foreground">{area.parents.join(t('pathSeparator'))}</p>
        ) : null}
      </div>
    );
  }
  if (loading) return <Skeleton className="h-4 w-28" />;
  return <span className="text-muted-foreground">{t('areaUnavailable')}</span>;
}

export function AssignmentPerson({ userId }: { userId: string }) {
  const labels = useLabels();
  return <PersonCell person={labels.person(userId)} loading={labels.peopleLoading} />;
}

export function AssignmentArea({ unitId }: { unitId: string }) {
  const labels = useLabels();
  return <AreaCell area={labels.area(unitId)} loading={labels.areaLoading(unitId)} />;
}
