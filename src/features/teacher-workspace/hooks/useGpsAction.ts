import { useCallback, useRef } from 'react';

import { useGeolocation, type GeolocationError, type Gps } from '@/features/public-creation';

export type GpsProblem =
  | { kind: 'device'; error: GeolocationError }
  | { kind: 'accuracy'; meters: number };

/** A running acquisition: the best accuracy so far (null before the first reading), and a way to stop. */
export interface GpsAcquisition {
  bestAccuracy: number | null;
  cancel: () => void;
}

/**
 * Runs an action that Smart Guard protects with ONE fresh GPS reading of this
 * device (no fallback exists in the API). The device is watched until a
 * reading reaches the documented 20 m, for up to 30 seconds
 * (`useGeolocation`); a less precise one is never sent: the Teacher is told
 * the best accuracy reached and can try again. Whether the reading is close
 * enough to the school (50 m) is the API's decision.
 */
export function useGpsAction() {
  const pending = useRef<((gps: Gps) => void) | null>(null);

  const { state, locate, cancel } = useGeolocation((gps) => {
    const run = pending.current;
    pending.current = null;
    run?.(gps);
  });

  const withGps = useCallback(
    (run: (gps: Gps) => void) => {
      // While a reading is being acquired, another tap starts nothing (one watch at a time).
      if (locate()) pending.current = run;
    },
    [locate],
  );

  const stop = useCallback(() => {
    pending.current = null;
    cancel();
  }, [cancel]);

  const problem: GpsProblem | null =
    state.status !== 'error'
      ? null
      : state.error === 'inaccurate' && state.bestAccuracy !== null
        ? { kind: 'accuracy', meters: state.bestAccuracy }
        : { kind: 'device', error: state.error };

  const acquisition: GpsAcquisition | null =
    state.status === 'locating' ? { bestAccuracy: state.bestAccuracy, cancel: stop } : null;

  return { withGps, locating: state.status === 'locating', problem, acquisition };
}
