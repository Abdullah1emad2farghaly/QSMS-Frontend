import { useCallback, useRef, useState } from 'react';

import {
  MAX_GPS_ACCURACY_METERS,
  useGeolocation,
  type GeolocationError,
  type Gps,
} from '@/features/public-creation';

export type GpsProblem =
  | { kind: 'device'; error: GeolocationError }
  | { kind: 'accuracy'; meters: number };

/**
 * Runs an action that Smart Guard protects with ONE fresh GPS reading of this
 * device (no fallback exists in the API). A reading less precise than the
 * documented 20 m is not sent: the Teacher is asked to capture again. Whether
 * the reading is close enough to the school (50 m) is the API's decision.
 */
export function useGpsAction() {
  const pending = useRef<((gps: Gps) => void) | null>(null);
  const [accuracyProblem, setAccuracyProblem] = useState<number | null>(null);

  const { state, locate } = useGeolocation((gps) => {
    const run = pending.current;
    pending.current = null;
    if (gps.accuracyMeters > MAX_GPS_ACCURACY_METERS) {
      setAccuracyProblem(gps.accuracyMeters);
      return;
    }
    run?.(gps);
  });

  const withGps = useCallback(
    (run: (gps: Gps) => void) => {
      setAccuracyProblem(null);
      pending.current = run;
      locate();
    },
    [locate],
  );

  const problem: GpsProblem | null =
    state.status === 'error'
      ? { kind: 'device', error: state.error }
      : accuracyProblem !== null
        ? { kind: 'accuracy', meters: accuracyProblem }
        : null;

  return { withGps, locating: state.status === 'locating', problem };
}
