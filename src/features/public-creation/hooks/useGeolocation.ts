import { useCallback, useEffect, useRef, useState } from 'react';

import { MAX_GPS_ACCURACY_METERS, type Gps } from '../types/public-creation.types';

export type GeolocationError =
  | 'unsupported'
  | 'insecure'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  /** Readings arrived, but none reached the required accuracy within the window. */
  | 'inaccurate';

export type GeolocationState =
  | { status: 'idle' }
  /** `bestAccuracy`: the most precise reading so far, in meters; null before the first one. */
  | { status: 'locating'; bestAccuracy: number | null }
  | { status: 'error'; error: GeolocationError; bestAccuracy: number | null };

/**
 * How long one acquisition may last before it stops: 60 seconds, so a phone
 * indoors or starting its GPS cold has time to move past the network-based
 * fix (often hundreds of meters) to a satellite one.
 */
export const GPS_ACQUISITION_TIMEOUT_MS = 60_000;

const WATCH_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  maximumAge: 0,
  timeout: GPS_ACQUISITION_TIMEOUT_MS,
};

/** The reading in the API's shape (`Gps`), rounded as before. */
function toGps(position: GeolocationPosition): Gps {
  return {
    latitude: Number(position.coords.latitude.toFixed(7)),
    longitude: Number(position.coords.longitude.toFixed(7)),
    accuracyMeters: Math.round(position.coords.accuracy * 10) / 10,
  };
}

/**
 * The geolocation permission when the browser can tell it (Permissions API),
 * so a permission already refused fails at once instead of starting a watch;
 * null when it cannot tell (the watch then asks, once, if needed).
 */
async function geolocationPermission(): Promise<PermissionState | null> {
  try {
    if (!('permissions' in navigator)) return null;
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status.state;
  } catch {
    return null;
  }
}

interface Acquisition {
  watchId: number | null;
  timer: number | null;
  best: Gps | null;
}

/**
 * Device location for Smart GPS Guards, watched until it is precise enough.
 *
 * `locate()` starts ONE acquisition (a second call while it runs does
 * nothing): `watchPosition` (high accuracy, no cached position) delivers
 * successive readings; the most precise is kept and never replaced by a
 * worse one. As soon as it reaches the required accuracy
 * (`MAX_GPS_ACCURACY_METERS`, 20 m) it is handed to `onPosition` and the
 * watch stops. After 60 seconds (`GPS_ACQUISITION_TIMEOUT_MS`) without such a reading the watch stops with
 * `inaccurate` (and the best accuracy reached) or `timeout` (no reading at
 * all): an imprecise reading is never handed over. `cancel()` stops it, and
 * so does unmounting; every watch and timer is cleared in every case.
 */
export function useGeolocation(onPosition: (gps: Gps) => void) {
  const [state, setState] = useState<GeolocationState>({ status: 'idle' });
  const callback = useRef(onPosition);
  const acquisition = useRef<Acquisition | null>(null);

  useEffect(() => {
    callback.current = onPosition;
  }, [onPosition]);

  /** Ends the running acquisition: clears its watch and its timer. Safe to call twice. */
  const stop = useCallback(() => {
    const current = acquisition.current;
    if (!current) return;
    acquisition.current = null;
    if (current.watchId !== null) navigator.geolocation.clearWatch(current.watchId);
    if (current.timer !== null) window.clearTimeout(current.timer);
  }, []);

  // Unmounting stops any acquisition; its late callbacks are ignored (see `isCurrent`).
  useEffect(() => stop, [stop]);

  /** Starts an acquisition; false when one is already running. */
  const locate = useCallback((): boolean => {
    if (acquisition.current) return false;
    if (!('geolocation' in navigator)) {
      setState({ status: 'error', error: 'unsupported', bestAccuracy: null });
      return true;
    }
    if (!window.isSecureContext) {
      setState({ status: 'error', error: 'insecure', bestAccuracy: null });
      return true;
    }

    const current: Acquisition = { watchId: null, timer: null, best: null };
    acquisition.current = current;
    setState({ status: 'locating', bestAccuracy: null });
    // A callback of an acquisition that was stopped, cancelled or unmounted changes nothing.
    const isCurrent = () => acquisition.current === current;
    const fail = (error: GeolocationError) => {
      stop();
      setState({ status: 'error', error, bestAccuracy: current.best?.accuracyMeters ?? null });
    };
    // The window is over without a precise enough reading.
    const expire = () => fail(current.best ? 'inaccurate' : 'timeout');

    void geolocationPermission().then((permission) => {
      if (!isCurrent()) return;
      if (permission === 'denied') {
        fail('denied');
        return;
      }
      current.timer = window.setTimeout(() => {
        if (isCurrent()) expire();
      }, GPS_ACQUISITION_TIMEOUT_MS);
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          if (!isCurrent()) return;
          const reading = toGps(position);
          if (current.best === null || reading.accuracyMeters < current.best.accuracyMeters) {
            current.best = reading;
          }
          if (current.best.accuracyMeters <= MAX_GPS_ACCURACY_METERS) {
            const accepted = current.best;
            stop();
            setState({ status: 'idle' });
            callback.current(accepted);
            return;
          }
          setState({ status: 'locating', bestAccuracy: current.best.accuracyMeters });
        },
        (error) => {
          if (!isCurrent()) return;
          if (error.code === error.PERMISSION_DENIED) fail('denied');
          else if (error.code === error.TIMEOUT) expire();
          // No position at all: location services are off or there is no signal. After a
          // first reading, a passing loss of signal only waits for the window to end.
          else if (current.best === null) fail('unavailable');
        },
        WATCH_OPTIONS,
      );
      // A browser may answer inside `watchPosition` itself, ending the acquisition
      // before its id is known: the watch is cleared here then.
      if (isCurrent()) current.watchId = watchId;
      else navigator.geolocation.clearWatch(watchId);
    });
    return true;
  }, [stop]);

  /** Stops the running acquisition, without an error. */
  const cancel = useCallback(() => {
    if (!acquisition.current) return;
    stop();
    setState({ status: 'idle' });
  }, [stop]);

  return { state, locate, cancel };
}
