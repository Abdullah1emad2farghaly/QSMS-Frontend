import { vi } from 'vitest';

/**
 * A controllable `navigator.geolocation` for tests (no real GPS, no simulated
 * production data): it records every `watchPosition` / `clearWatch`, and a
 * test pushes readings or errors to the running watches, as a device would.
 */

export interface FakeCoords {
  latitude: number;
  longitude: number;
  /** Meters; lower is more precise. */
  accuracy: number;
}

/** A reading at the test school's coordinates with the given accuracy. */
export const coordsWithAccuracy = (accuracy: number): FakeCoords => ({
  latitude: 30.0444,
  longitude: 31.2357,
  accuracy,
});

const ERROR_CODES = { PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as const;
export type FakeGeolocationError = keyof typeof ERROR_CODES;

function positionError(kind: FakeGeolocationError): GeolocationPositionError {
  return { code: ERROR_CODES[kind], message: kind, ...ERROR_CODES };
}

interface Watch {
  success: PositionCallback;
  failure: PositionErrorCallback | null | undefined;
  options: PositionOptions | undefined;
}

export class FakeGeolocation {
  readonly watches = new Map<number, Watch>();
  private nextId = 1;
  /** Called for every new watch, e.g. to answer it at once. */
  onWatch: ((id: number) => void) | null = null;

  readonly watchPosition = vi.fn(
    (
      success: PositionCallback,
      failure?: PositionErrorCallback | null,
      options?: PositionOptions,
    ) => {
      const id = this.nextId++;
      this.watches.set(id, { success, failure, options });
      this.onWatch?.(id);
      return id;
    },
  );

  readonly clearWatch = vi.fn((id: number) => {
    this.watches.delete(id);
  });

  /** Never used by the app since it watches; failing loudly keeps it that way. */
  readonly getCurrentPosition = vi.fn(() => {
    throw new Error('getCurrentPosition is not expected: the app watches the position.');
  });

  /** How many watches are running (not cleared). */
  get active(): number {
    return this.watches.size;
  }

  /** Sends a reading to every running watch (or only to `id`). */
  emit(coords: FakeCoords, id?: number) {
    for (const [watchId, watch] of [...this.watches]) {
      if (id !== undefined && watchId !== id) continue;
      watch.success({ coords, timestamp: Date.now() } as unknown as GeolocationPosition);
    }
  }

  /** Sends an error to every running watch (or only to `id`). */
  fail(kind: FakeGeolocationError, id?: number) {
    for (const [watchId, watch] of [...this.watches]) {
      if (id !== undefined && watchId !== id) continue;
      watch.failure?.(positionError(kind));
    }
  }
}

/**
 * Installs a fresh fake on `navigator.geolocation` on a secure page, and
 * returns it. `permission` answers the Permissions API query (null: no
 * Permissions API, so the hook cannot tell and simply starts the watch).
 */
export function installGeolocation(
  options: { permission?: PermissionState | null } = {},
): FakeGeolocation {
  const fake = new FakeGeolocation();
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  Object.defineProperty(navigator, 'geolocation', { value: fake, configurable: true });
  const permission = options.permission ?? null;
  Object.defineProperty(navigator, 'permissions', {
    configurable: true,
    value:
      permission === null
        ? undefined
        : { query: vi.fn(() => Promise.resolve({ state: permission } as PermissionStatus)) },
  });
  return fake;
}

/**
 * For flows that only need "the device gives this": every new watch is
 * answered right away with what `answer()` returns at that moment: a reading
 * (one that is not precise enough is followed by the end of the 30-second
 * window, as a device that never improves), or a failure.
 */
export function answerEveryWatch(
  fake: FakeGeolocation,
  answer: () => FakeCoords | FakeGeolocationError,
) {
  fake.onWatch = (id) => {
    queueMicrotask(() => {
      const value = answer();
      if (typeof value === 'string') {
        fake.fail(value, id);
        return;
      }
      fake.emit(value, id);
      if (value.accuracy > 20) fake.fail('TIMEOUT', id);
    });
  };
}
