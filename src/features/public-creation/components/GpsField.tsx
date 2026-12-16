import { Crosshair, ExternalLink, LoaderCircle, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Alert, Button } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

import { GPS_ACQUISITION_TIMEOUT_MS, useGeolocation } from '../hooks/useGeolocation';
import { GpsAcquisitionStatus } from './GpsAcquisitionStatus';
import { MAX_GPS_ACCURACY_METERS, type Gps } from '../types/public-creation.types';

interface GpsFieldProps {
  value: Gps | null;
  onChange: (value: Gps) => void;
  error?: string | undefined;
  id?: string;
}

/**
 * School GPS position from the device, watched until it reaches the accuracy
 * the backend requires (20 m or better) for up to 60 seconds, with the best
 * accuracy so far on screen. Only a precise enough reading is kept; a value
 * that is too coarse (e.g. stored before) is shown with guidance to try again.
 * Coordinates are never typed by hand.
 */
export function GpsField({ value, onChange, error, id }: GpsFieldProps) {
  const { t, i18n } = useTranslation('registration');
  const { state, locate, cancel } = useGeolocation(onChange);
  const locating = state.status === 'locating';
  const tooCoarse = value !== null && value.accuracyMeters > MAX_GPS_ACCURACY_METERS;
  const number = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language, {
    maximumFractionDigits: 6,
  });

  return (
    <div id={id} className="space-y-3">
      <div
        className={cn(
          'rounded-xl border p-4',
          error ? 'border-destructive/50' : 'border-border',
          value && !tooCoarse ? 'bg-success-soft/50' : 'bg-muted/40',
        )}
      >
        {value ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <MapPin
                aria-hidden
                className={cn(
                  'mt-0.5 size-5 shrink-0',
                  tooCoarse ? 'text-warning' : 'text-success',
                )}
              />
              <div className="text-sm">
                <p dir="ltr" className="text-start font-medium tabular-nums">
                  {number.format(value.latitude)}, {number.format(value.longitude)}
                </p>
                <p className="text-muted-foreground">
                  {t('gps.accuracy', { meters: number.format(value.accuracyMeters) })}
                </p>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${value.latitude}&mlon=${value.longitude}#map=18/${value.latitude}/${value.longitude}`}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="mt-1 inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                >
                  {t('gps.viewOnMap')}
                  <ExternalLink aria-hidden className="size-3.5" />
                </a>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => locate()} loading={locating}>
              {t('gps.retake')}
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">{t('gps.instructions')}</p>
            <Button onClick={() => locate()} disabled={locating}>
              {locating ? (
                <LoaderCircle aria-hidden className="size-4 animate-spin" />
              ) : (
                <Crosshair aria-hidden className="size-4" />
              )}
              {locating ? t('gps.locating') : t('gps.capture')}
            </Button>
          </div>
        )}
      </div>

      {state.status === 'locating' ? (
        <GpsAcquisitionStatus bestAccuracy={state.bestAccuracy} onCancel={cancel} />
      ) : null}

      {tooCoarse ? (
        <Alert tone="warning">{t('gps.tooInaccurateHelp', { max: MAX_GPS_ACCURACY_METERS })}</Alert>
      ) : null}
      {state.status === 'error' ? (
        <Alert tone="danger">
          {t(`gps.errors.${state.error}` as const, {
            meters: number.format(state.bestAccuracy ?? 0),
            max: MAX_GPS_ACCURACY_METERS,
            seconds: GPS_ACQUISITION_TIMEOUT_MS / 1000,
          })}
        </Alert>
      ) : null}
      {error && !tooCoarse ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
