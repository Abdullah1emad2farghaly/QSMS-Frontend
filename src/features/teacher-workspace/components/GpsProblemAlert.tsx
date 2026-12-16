import { useTranslation } from 'react-i18next';

import { Alert } from '@/components/ui';
import {
  GPS_ACQUISITION_TIMEOUT_MS,
  GpsAcquisitionStatus,
  MAX_GPS_ACCURACY_METERS,
} from '@/features/public-creation';

import type { GpsAcquisition, GpsProblem } from '../hooks/useGpsAction';

/**
 * The location of a protected action: while it is being acquired, its
 * progress (best accuracy so far, and a way to stop); afterwards, why no
 * location could be sent: the device refused or failed, or no reading reached
 * the accuracy the API accepts (with the best one reached). The wording is
 * the one the app already uses when capturing a location (`registration:gps`).
 */
export function GpsProblemAlert({
  problem,
  acquisition = null,
}: {
  problem: GpsProblem | null;
  acquisition?: GpsAcquisition | null;
}) {
  const { t, i18n } = useTranslation('registration');
  if (acquisition) {
    return (
      <GpsAcquisitionStatus bestAccuracy={acquisition.bestAccuracy} onCancel={acquisition.cancel} />
    );
  }
  if (!problem) return null;
  const number = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language, {
    maximumFractionDigits: 1,
  });
  return (
    <Alert tone="warning">
      {problem.kind === 'device'
        ? t(`gps.errors.${problem.error}`, {
            meters: 0,
            max: MAX_GPS_ACCURACY_METERS,
            seconds: GPS_ACQUISITION_TIMEOUT_MS / 1000,
          })
        : t('gps.errors.inaccurate', {
            meters: number.format(problem.meters),
            max: MAX_GPS_ACCURACY_METERS,
            seconds: GPS_ACQUISITION_TIMEOUT_MS / 1000,
          })}
    </Alert>
  );
}
