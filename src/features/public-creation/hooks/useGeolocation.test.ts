import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  coordsWithAccuracy,
  installGeolocation,
  type FakeGeolocation,
} from '../../../../tests/setup/fake-geolocation';
import { GPS_ACQUISITION_TIMEOUT_MS, useGeolocation } from './useGeolocation';

let geo: FakeGeolocation;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  geo = installGeolocation();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Renders the hook and starts an acquisition; the watch is running when it resolves. */
async function startAcquisition(permission?: PermissionState) {
  if (permission) geo = installGeolocation({ permission });
  const onPosition = vi.fn();
  const hook = renderHook(() => useGeolocation(onPosition));
  act(() => {
    hook.result.current.locate();
  });
  await settle();
  return { ...hook, onPosition };
}

/** Lets the asynchronous permission check finish (the watch starts after it). */
const settle = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

const send = (accuracy: number) =>
  act(() => {
    geo.emit(coordsWithAccuracy(accuracy));
  });

describe('useGeolocation (watchPosition)', () => {
  it('watches with high accuracy, no cached position and the 30-second window', async () => {
    const { result } = await startAcquisition();
    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
    expect(geo.watchPosition.mock.calls[0]?.[2]).toEqual({
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: GPS_ACQUISITION_TIMEOUT_MS,
    });
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({ status: 'locating', bestAccuracy: null });
  });

  it('follows readings that improve, and accepts the first one within 20 m (then stops)', async () => {
    const { result, onPosition } = await startAcquisition();
    send(80);
    expect(result.current.state).toEqual({ status: 'locating', bestAccuracy: 80 });
    send(42.36);
    expect(result.current.state).toEqual({ status: 'locating', bestAccuracy: 42.4 });
    expect(onPosition).not.toHaveBeenCalled();

    send(12);
    expect(onPosition).toHaveBeenCalledTimes(1);
    expect(onPosition).toHaveBeenCalledWith({
      latitude: 30.0444,
      longitude: 31.2357,
      accuracyMeters: 12,
    });
    expect(result.current.state).toEqual({ status: 'idle' });
    expect(geo.clearWatch).toHaveBeenCalledWith(1);
    expect(geo.active).toBe(0);
  });

  it('accepts exactly 20 m, and nothing coarser', async () => {
    const { onPosition } = await startAcquisition();
    send(20.1);
    expect(onPosition).not.toHaveBeenCalled();
    send(20);
    expect(onPosition).toHaveBeenCalledWith(expect.objectContaining({ accuracyMeters: 20 }));
  });

  it('keeps the best reading when later ones are less precise', async () => {
    const { result } = await startAcquisition();
    send(35);
    send(60);
    send(90);
    expect(result.current.state).toEqual({ status: 'locating', bestAccuracy: 35 });
  });

  it('succeeds before the window ends and leaves no timer behind', async () => {
    const { onPosition } = await startAcquisition();
    send(50);
    act(() => {
      vi.advanceTimersByTime(GPS_ACQUISITION_TIMEOUT_MS - 1000);
    });
    send(8);
    expect(onPosition).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    expect(geo.active).toBe(0);
  });

  it('stops after 30 seconds with the best accuracy when none was precise enough', async () => {
    const { result, onPosition } = await startAcquisition();
    send(48);
    send(31.5);
    act(() => {
      vi.advanceTimersByTime(GPS_ACQUISITION_TIMEOUT_MS);
    });
    expect(result.current.state).toEqual({
      status: 'error',
      error: 'inaccurate',
      bestAccuracy: 31.5,
    });
    // Never handed over silently.
    expect(onPosition).not.toHaveBeenCalled();
    expect(geo.active).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('says "timeout" when no reading arrived at all, also on the browser\'s own timeout', async () => {
    const { result } = await startAcquisition();
    act(() => {
      vi.advanceTimersByTime(GPS_ACQUISITION_TIMEOUT_MS);
    });
    expect(result.current.state).toEqual({ status: 'error', error: 'timeout', bestAccuracy: null });
    expect(geo.active).toBe(0);

    act(() => {
      result.current.locate();
    });
    await settle();
    act(() => {
      geo.fail('TIMEOUT');
    });
    expect(result.current.state).toEqual({ status: 'error', error: 'timeout', bestAccuracy: null });
    expect(geo.active).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reports a refused permission as "denied", and stops', async () => {
    const { result } = await startAcquisition();
    act(() => {
      geo.fail('PERMISSION_DENIED');
    });
    expect(result.current.state).toEqual({ status: 'error', error: 'denied', bestAccuracy: null });
    expect(geo.active).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not start a watch (or ask again) when the permission is already denied', async () => {
    const { result } = await startAcquisition('denied');
    expect(geo.watchPosition).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({ status: 'error', error: 'denied', bestAccuracy: null });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('watches when the permission is granted or not asked yet', async () => {
    await startAcquisition('granted');
    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
    await startAcquisition('prompt');
    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
  });

  it('reports no position at all as "unavailable" (a signal problem, not a permission one)', async () => {
    const { result } = await startAcquisition();
    act(() => {
      geo.fail('POSITION_UNAVAILABLE');
    });
    expect(result.current.state).toEqual({
      status: 'error',
      error: 'unavailable',
      bestAccuracy: null,
    });
    expect(geo.active).toBe(0);
  });

  it('keeps watching through a passing loss of signal after a first reading', async () => {
    const { result, onPosition } = await startAcquisition();
    send(40);
    act(() => {
      geo.fail('POSITION_UNAVAILABLE');
    });
    expect(result.current.state).toEqual({ status: 'locating', bestAccuracy: 40 });
    send(15);
    expect(onPosition).toHaveBeenCalledTimes(1);
  });

  it('stops on cancel, without an error, and ignores late readings', async () => {
    const { result, onPosition } = await startAcquisition();
    send(45);
    const [success] = geo.watchPosition.mock.calls[0] ?? [];
    act(() => {
      result.current.cancel();
    });
    expect(result.current.state).toEqual({ status: 'idle' });
    expect(geo.clearWatch).toHaveBeenCalledWith(1);
    expect(geo.active).toBe(0);
    expect(vi.getTimerCount()).toBe(0);

    // A reading the browser had already queued changes nothing.
    act(() => {
      success?.({ coords: coordsWithAccuracy(5), timestamp: 0 } as unknown as GeolocationPosition);
    });
    expect(onPosition).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({ status: 'idle' });
  });

  it('stops when the component unmounts, and a late reading does nothing', async () => {
    const { unmount, onPosition } = await startAcquisition();
    const [success] = geo.watchPosition.mock.calls[0] ?? [];
    unmount();
    expect(geo.clearWatch).toHaveBeenCalledWith(1);
    expect(geo.active).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    success?.({ coords: coordsWithAccuracy(5), timestamp: 0 } as unknown as GeolocationPosition);
    expect(onPosition).not.toHaveBeenCalled();
  });

  it('stops when unmounted while the permission is still being checked', async () => {
    geo = installGeolocation({ permission: 'granted' });
    const { result, unmount } = renderHook(() => useGeolocation(vi.fn()));
    act(() => {
      result.current.locate();
    });
    unmount();
    await settle();
    expect(geo.watchPosition).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('never starts a second watch while one is running', async () => {
    const { result } = await startAcquisition();
    let again = true;
    act(() => {
      again = result.current.locate();
      result.current.locate();
    });
    await settle();
    expect(again).toBe(false);
    expect(geo.watchPosition).toHaveBeenCalledTimes(1);
    expect(geo.active).toBe(1);
  });

  it('clears a watch that ended inside watchPosition itself', async () => {
    geo.onWatch = (id) => geo.emit(coordsWithAccuracy(6), id);
    const { onPosition } = await startAcquisition();
    expect(onPosition).toHaveBeenCalledTimes(1);
    expect(geo.clearWatch).toHaveBeenCalledWith(1);
    expect(geo.active).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('can try again after a failure, with a fresh watch and a fresh best reading', async () => {
    const { result, onPosition } = await startAcquisition();
    send(70);
    act(() => {
      vi.advanceTimersByTime(GPS_ACQUISITION_TIMEOUT_MS);
    });
    expect(result.current.state).toMatchObject({ error: 'inaccurate', bestAccuracy: 70 });

    act(() => {
      result.current.locate();
    });
    await settle();
    expect(geo.watchPosition).toHaveBeenCalledTimes(2);
    expect(result.current.state).toEqual({ status: 'locating', bestAccuracy: null });
    send(90);
    expect(result.current.state).toEqual({ status: 'locating', bestAccuracy: 90 });
    send(9);
    expect(onPosition).toHaveBeenCalledTimes(1);
    expect(geo.active).toBe(0);
  });

  it('explains an insecure page or a browser without geolocation, without watching', () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true });
    const { result } = renderHook(() => useGeolocation(vi.fn()));
    act(() => {
      result.current.locate();
    });
    expect(result.current.state).toEqual({
      status: 'error',
      error: 'insecure',
      bestAccuracy: null,
    });
    expect(geo.watchPosition).not.toHaveBeenCalled();
  });
});
