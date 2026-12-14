import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * - `idle`: nothing tried yet (the first attempt is scheduled)
 * - `blocked`: the browser refused to start without a gesture: the visitor starts it
 * - `loading` · `playing` · `paused` · `ended`
 * - `unavailable`: no URL, or the file could not be loaded or decoded
 */
export type RecitationStatus =
  'idle' | 'blocked' | 'loading' | 'playing' | 'paused' | 'ended' | 'unavailable';

export interface Recitation {
  status: RecitationStatus;
  muted: boolean;
  /**
   * Tries to start on its own, at the moment the page chooses (the Mushaf landing
   * on page 19). Only the first call of a page load does anything.
   */
  autoplay: () => void;
  /** Starts, or resumes, the recitation (also from `blocked`). */
  play: () => void;
  pause: () => void;
  /** From the beginning. */
  replay: () => void;
  toggleMute: () => void;
}

/**
 * Autoplay is tried once per page load, not once per mount: coming back to the
 * page, or React re-mounting it, never starts the recitation by itself again.
 * The flag is set only when `autoplay()` actually runs, so StrictMode's
 * mount → unmount → mount still gets its one attempt.
 */
let autoplayAttempted = false;

/** Test hook: lets each test start from a fresh page load. */
export function resetRecitationAutoplayForTests(): void {
  autoplayAttempted = false;
}

function isNotAllowed(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'NotAllowedError';
}

function isAborted(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * One `<audio>` for the page, created once. Browsers may refuse to play sound
 * before the visitor interacts with the page; that refusal is respected and
 * becomes `blocked` (the UI then offers "Listen"), never worked around.
 */
export function useRecitation(src: string): Recitation {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<RecitationStatus>(src ? 'idle' : 'unavailable');
  const [muted, setMuted] = useState(false);

  const start = useCallback((fromAutoplay: boolean) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.error) {
      setStatus('unavailable');
      return;
    }
    // Only now is the file fetched: nothing is downloaded before the first attempt.
    audio.preload = 'auto';
    setStatus('loading');
    let attempt: Promise<void> | undefined;
    try {
      attempt = audio.play();
    } catch (error) {
      setStatus(isNotAllowed(error) ? 'blocked' : 'unavailable');
      return;
    }
    // Older engines return nothing; the media events below report the outcome.
    attempt?.catch((error: unknown) => {
      if (isAborted(error)) return; // paused or replaced before it started
      if (isNotAllowed(error)) setStatus(fromAutoplay ? 'blocked' : 'paused');
      else setStatus('unavailable');
    });
  }, []);

  useEffect(() => {
    if (!src) return undefined;

    const audio = new Audio();
    audio.preload = 'none';
    audio.src = src;
    audioRef.current = audio;

    const onPlaying = () => setStatus('playing');
    const onWaiting = () => setStatus('loading');
    const onPause = () =>
      setStatus((current) =>
        current === 'unavailable' ? current : audio.ended ? 'ended' : 'paused',
      );
    const onEnded = () => setStatus('ended');
    const onError = () => setStatus('unavailable');
    const onVolume = () => setMuted(audio.muted);

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
    audio.addEventListener('volumechange', onVolume);

    // A page shown again in the same load does not start on its own again.
    if (autoplayAttempted) setStatus('paused');

    return () => {
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('volumechange', onVolume);
      audio.pause();
      // Stops any download in progress.
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    };
  }, [src]);

  const autoplay = useCallback(() => {
    if (autoplayAttempted || !audioRef.current) return;
    autoplayAttempted = true;
    start(true);
  }, [start]);

  const play = useCallback(() => start(false), [start]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const replay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    try {
      audio.currentTime = 0;
    } catch {
      // Not seekable yet (nothing loaded): playing starts from the beginning anyway.
    }
    start(false);
  }, [start]);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !audio.muted;
    setMuted(audio.muted);
  }, []);

  return { status, muted, autoplay, play, pause, replay, toggleMute };
}
