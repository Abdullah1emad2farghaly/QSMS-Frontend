/** requestAnimationFrame, or a 16 ms timer where there is none (some test environments). */
const frameOf = (callback: FrameRequestCallback): number =>
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(callback)
    : window.setTimeout(() => callback(performance.now()), 16);
const cancelFrame = (handle: number) =>
  typeof cancelAnimationFrame === 'function'
    ? cancelAnimationFrame(handle)
    : window.clearTimeout(handle);

/**
 * Runs `onFrame(t)` on every animation frame for `duration` ms, t going 0 → 1,
 * and resolves after the frame with t = 1. Aborting stops it at once (the
 * promise resolves without a final frame). A zero duration is one frame at 1.
 */
export function animate(
  duration: number,
  onFrame: (t: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    if (duration <= 0) {
      onFrame(1);
      return resolve();
    }
    let start: number | null = null;
    let frame = 0;
    const onAbort = () => {
      cancelFrame(frame);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    const step = (now: number) => {
      start ??= now;
      const t = Math.min(1, (now - start) / duration);
      onFrame(t);
      if (t < 1) frame = frameOf(step);
      else {
        signal?.removeEventListener('abort', onAbort);
        resolve();
      }
    };
    frame = frameOf(step);
  });
}

/** Waits `ms`, or less if aborted. */
export function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    }
    signal?.addEventListener('abort', done, { once: true });
  });
}

/** The next painted frame (after React has committed what was just set). */
export function nextFrame(): Promise<void> {
  return new Promise((resolve) => frameOf(() => frameOf(() => resolve())));
}
