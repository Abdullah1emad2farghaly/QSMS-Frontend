import { useCallback, useEffect, useRef, useState } from 'react';

import type { Gps } from '../types/public-creation.types';

export type GeolocationError = 'unsupported' | 'insecure' | 'denied' | 'unavailable' | 'timeout';

export type GeolocationState =
  { status: 'idle' } | { status: 'locating' } | { status: 'error'; error: GeolocationError };

const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20_000,
  maximumAge: 0,
};

/**
 * One-shot device location with high accuracy. The reading is returned as-is
 * (including its accuracy); deciding whether it is good enough is the form's job.
 */
export function useGeolocation(onPosition: (gps: Gps) => void) {
  const [state, setState] = useState<GeolocationState>({ status: 'idle' });
  const callback = useRef(onPosition);
  const mounted = useRef(true);

  useEffect(() => {
    callback.current = onPosition;
  }, [onPosition]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'error', error: 'unsupported' });
      return;
    }
    if (!window.isSecureContext) {
      setState({ status: 'error', error: 'insecure' });
      return;
    }

    setState({ status: 'locating' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mounted.current) return;
        setState({ status: 'idle' });
        callback.current({
          latitude: Number(position.coords.latitude.toFixed(7)),
          longitude: Number(position.coords.longitude.toFixed(7)),
          accuracyMeters: Math.round(position.coords.accuracy * 10) / 10,
        });
      },
      (error) => {
        if (!mounted.current) return;
        const reason: GeolocationError =
          error.code === error.PERMISSION_DENIED
            ? 'denied'
            : error.code === error.TIMEOUT
              ? 'timeout'
              : 'unavailable';
        setState({ status: 'error', error: reason });
      },
      POSITION_OPTIONS,
    );
  }, []);

  return { state, locate };
}
