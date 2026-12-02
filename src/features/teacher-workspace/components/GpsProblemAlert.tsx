import { useTranslation } from 'react-i18next';

import { Alert } from '@/components/ui';
import { MAX_GPS_ACCURACY_METERS } from '@/features/public-creation';

import type { GpsProblem } from '../hooks/useGpsAction';

/**
 * Why no location could be sent: the device refused or failed, or the reading
 * was less precise than the API accepts. The wording is the one the app
 * already uses when capturing a location (`registration:gps`).
 */
export function GpsProblemAlert({ problem }: { problem: GpsProblem | null }) {
  const { t } = useTranslation('registration');
  if (!problem) return null;
  return (
    <Alert tone="warning">
      {problem.kind === 'device'
        ? t(`gps.errors.${problem.error}`)
        : t('gps.tooInaccurateHelp', { max: MAX_GPS_ACCURACY_METERS })}
    </Alert>
  );
}
