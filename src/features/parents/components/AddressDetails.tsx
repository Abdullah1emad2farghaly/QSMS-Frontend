import { useTranslation } from 'react-i18next';

import { DetailRow } from '@/components/shared';
import { Skeleton } from '@/components/ui';
import { useAdministrativeUnits, type AdministrativeUnitDetails } from '@/features/reference-data';
import { formatDate } from '@/lib/utils/format-date';

import type { ParentAddress } from '../types/parent.types';

/** The unit's localized path, root first, ending with the unit itself. */
function unitPath(unit: AdministrativeUnitDetails): string[] {
  const names = unit.path.map((part) => part.name);
  return unit.path.at(-1)?.id === unit.id ? names : [...names, unit.name];
}

/**
 * Rows of a Parent's current address (a Student shows its Parent's): the
 * area, which follows the school the Parent was registered through (read from
 * `GET /administrative-units/{id}`), and the typed locality. Missing parts are
 * said, never invented.
 */
export function AddressDetails({
  address,
  language,
}: {
  address: ParentAddress;
  language: string;
}) {
  const { t } = useTranslation('parents');
  const [unit] = useAdministrativeUnits(
    address.administrativeUnitId ? [address.administrativeUnitId] : [],
  );

  return (
    <>
      <DetailRow label={t('address.area')}>
        {address.administrativeUnitId === null ? (
          <span className="text-muted-foreground">{t('address.noArea')}</span>
        ) : unit?.data ? (
          unitPath(unit.data).join(t('address.pathSeparator'))
        ) : unit?.isError ? (
          <span className="text-muted-foreground">{t('address.areaUnavailable')}</span>
        ) : (
          <>
            <Skeleton className="h-4 w-full max-w-48" />
            <span className="sr-only">{t('loading')}</span>
          </>
        )}
      </DetailRow>
      <DetailRow label={t('address.locality')}>
        {address.villageName ?? (
          <span className="text-muted-foreground">{t('address.noLocality')}</span>
        )}
      </DetailRow>
      <DetailRow label={t('address.since')}>
        <time dateTime={address.since}>{formatDate(address.since, language)}</time>
      </DetailRow>
    </>
  );
}
