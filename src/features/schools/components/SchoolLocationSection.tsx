import { ChevronRight, ExternalLink } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { School } from '../types/school.types';
import { addressUnits, mapUrl } from '../utils/school-display';
import { DetailRow, SchoolSection } from './SchoolSection';

function AddressPath({ school }: { school: School }) {
  const { t } = useTranslation('schools');
  const units = addressUnits(school);
  if (units.length === 0)
    return <span className="text-muted-foreground">{t('details.noAddress')}</span>;
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
      {units.map((unit, index) => (
        <li key={`${unit}-${index}`} className="flex items-center gap-1">
          {index > 0 ? (
            <ChevronRight aria-hidden className="size-3.5 text-muted-foreground rtl:rotate-180" />
          ) : null}
          {unit}
        </li>
      ))}
    </ol>
  );
}

/** Coordinates and accuracy of a GPS reading, with a map link. */
export function GpsReading({ gps }: { gps: School['gps'] }) {
  const { t, i18n } = useTranslation('schools');
  const number = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language, {
    maximumFractionDigits: 6,
  });
  return (
    <>
      <span className="block">
        <bdi dir="ltr" className="tabular-nums">
          {number.format(gps.latitude)}, {number.format(gps.longitude)}
        </bdi>
      </span>
      <span className="block text-xs font-normal text-muted-foreground">
        {t('details.accuracy', { meters: number.format(gps.accuracyMeters) })}
      </span>
      <a
        href={mapUrl(gps)}
        target="_blank"
        rel="noreferrer noopener"
        className="mt-1 inline-flex items-center gap-1 text-sm text-primary underline-offset-4 hover:underline"
      >
        {t('details.viewOnMap')}
        <ExternalLink aria-hidden className="size-3.5" />
      </a>
    </>
  );
}

/** Address (root first), locality and GPS of a school, as the API returns them. */
export function SchoolLocationSection({ school, aside }: { school: School; aside?: ReactNode }) {
  const { t } = useTranslation('schools');
  return (
    <SchoolSection headingId="school-location" title={t('details.locationTitle')} aside={aside}>
      <dl className="divide-y divide-border">
        <DetailRow label={t('details.address')}>
          <AddressPath school={school} />
        </DetailRow>
        <DetailRow label={t('details.locality')}>
          {school.villageName ?? <span className="text-muted-foreground">{t('details.none')}</span>}
        </DetailRow>
        <DetailRow label={t('details.gps')}>
          <GpsReading gps={school.gps} />
        </DetailRow>
      </dl>
    </SchoolSection>
  );
}
