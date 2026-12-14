import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

import { GPS_ACQUISITION_TIMEOUT_MS } from '../hooks/useGeolocation';
import { MAX_GPS_ACCURACY_METERS } from '../types/public-creation.types';

/**
 * While a location is being acquired: that it is running (up to 30 seconds),
 * the best accuracy so far in meters against the 20 m needed, as a bar that
 * fills as the accuracy improves, and a way to stop.
 */
export function GpsAcquisitionStatus({
  bestAccuracy,
  onCancel,
  className,
}: {
  bestAccuracy: number | null;
  onCancel: () => void;
  className?: string;
}) {
  const { t, i18n } = useTranslation('registration');
  const number = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language, {
    maximumFractionDigits: 1,
  });
  // 100% at the required accuracy; a reading twice as coarse fills half the bar.
  const progress =
    bestAccuracy === null
      ? 0
      : Math.min(100, Math.round((MAX_GPS_ACCURACY_METERS / Math.max(bestAccuracy, 0.1)) * 100));

  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary-soft/40 p-4 sm:flex-row sm:items-center',
        className,
      )}
    >
      <LoaderCircle aria-hidden className="size-5 shrink-0 animate-spin text-primary" />
      <div className="min-w-0 flex-1 space-y-2">
        <div role="status" className="space-y-0.5">
          <p className="text-sm font-medium">
            {t('gps.acquiring', { seconds: GPS_ACQUISITION_TIMEOUT_MS / 1000 })}
          </p>
          <p className="text-sm text-pretty text-muted-foreground">
            {bestAccuracy === null
              ? t('gps.waitingFirst')
              : t('gps.bestSoFar', {
                  meters: number.format(bestAccuracy),
                  max: number.format(MAX_GPS_ACCURACY_METERS),
                })}
          </p>
        </div>
        <div aria-hidden className="h-1.5 w-full overflow-hidden rounded-full bg-primary/15">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
      <Button
        variant="secondary"
        size="sm"
        onClick={onCancel}
        className="self-start sm:self-center"
      >
        {t('gps.cancel')}
      </Button>
    </div>
  );
}
