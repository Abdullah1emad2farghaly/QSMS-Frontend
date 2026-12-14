import { ChevronLeft, ChevronRight, Columns2, RotateCcw, Square } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';

import { useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';

import {
  canTurnBack,
  canTurnForward,
  OPENING_LEAVES,
  OPENING_RIGHT_PAGE,
  PAGE_LOAD_TIMEOUT_MS,
  PAGE_RATIO,
  pagesAround,
} from '../constants/mushaf';
import { RECITED_AYAH } from '../constants/recitation';
import { useMushafPages } from '../hooks/useMushafPages';
import { animate, nextFrame, wait } from '../utils/animate';
import { castShadow, easeTurn } from '../utils/page-curl';
import { MushafCover, MushafEndpaper } from './MushafArt';
import { CoverLeaf, PaperLeaf, type LeafHandle } from './MushafLeaf';
import { MushafPage, type PageFace } from './MushafPage';

/*
 * The Madinah Mushaf of the hero: real printed pages (KFGQPC page images) in a
 * book that opens, riffles to page 19 and lets the visitor turn a few pages.
 *
 * The stage is laid out physically (dir="ltr"), as a Mushaf is bound on the
 * right whatever the interface language: the spine is in the middle, the unread
 * pages on the left, the read ones on the right. A turn moves a leaf from left
 * to right (forward) or back. Static pages show what lies under the leaves;
 * leaves are mounted only while they turn. Frames are written straight to the
 * DOM (transform and opacity only), so React renders once per turn, not per frame.
 */

type Phase = 'loading' | 'opening' | 'open' | 'closed';

interface LeafSpec {
  id: number;
  kind: 'paper' | 'cover';
  front: number | null;
  back: number | null;
  z: number;
  initial: 0 | 1;
}

const OPENING_PAGES = [16, 17, 18, 19, 20];
const OPENING_SPREAD = [OPENING_RIGHT_PAGE, OPENING_RIGHT_PAGE + 1];
const TURN_MS = 1150;

/** The closed book as it rests: the cover over its two riffled leaves, the text block under them. */
function closedLeaves(): LeafSpec[] {
  return [
    ...OPENING_LEAVES.map((leaf, index): LeafSpec => ({
      id: 2 + index,
      kind: 'paper',
      ...leaf,
      z: 0.66 - index * 0.33,
      initial: 0,
    })).reverse(),
    { id: 1, kind: 'cover', front: null, back: null, z: 1, initial: 0 },
  ];
}

interface MushafBookProps {
  /** Called once each time the book lands open on page 19 (the recitation starts with it). */
  onOpened: () => void;
  reciting: boolean;
}

export function MushafBook({ onOpened, reciting }: MushafBookProps) {
  const { t, i18n } = useTranslation('landing');
  const language = i18n.resolvedLanguage ?? 'en';
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const compact = useMediaQuery('(max-width: 639px)');

  const [phase, setPhase] = useState<Phase>('loading');
  const [rightPage, setRightPage] = useState(OPENING_RIGHT_PAGE);
  const [left, setLeft] = useState<PageFace>(OPENING_RIGHT_PAGE + 1);
  const [right, setRight] = useState<PageFace>(null);
  const [leaves, setLeaves] = useState<LeafSpec[]>(closedLeaves);
  const [busy, setBusy] = useState(false);
  const [focusPage, setFocusPage] = useState(false);
  /** The cover has been lifted: the book glides from closed (centred) to open (spine centred). */
  const [lifted, setLifted] = useState(false);

  const pages = useMushafPages(
    phase === 'open' ? pagesAround(rightPage) : OPENING_PAGES,
    OPENING_SPREAD,
  );
  const spreadReady = OPENING_SPREAD.every((page) => pages[page] === 'ready');
  const spreadFailed = OPENING_SPREAD.some((page) => pages[page] === 'error');

  const handles = useRef(new Map<number, LeafHandle>());
  const registrars = useRef(new Map<number, (handle: LeafHandle | null) => void>());
  /** Leaves rise only a hair above the pages: any more would show under the perspective. */
  const topZ = useRef(1);
  const nextId = useRef(100);
  const runRef = useRef<AbortController | null>(null);
  const rightPageRef = useRef(rightPage);
  rightPageRef.current = rightPage;
  const onOpenedRef = useRef(onOpened);
  onOpenedRef.current = onOpened;
  const leftShadow = useRef<HTMLDivElement>(null);
  const rightShadow = useRef<HTMLDivElement>(null);

  /** A stable registration callback per leaf, so a leaf never re-initialises mid-turn. */
  const registrar = useCallback((id: number) => {
    let register = registrars.current.get(id);
    if (!register) {
      register = (handle) => {
        if (handle) handles.current.set(id, handle);
        else handles.current.delete(id);
      };
      registrars.current.set(id, register);
    }
    return register;
  }, []);

  const shadows = useCallback((progress: number) => {
    const amount = castShadow(progress);
    if (leftShadow.current)
      leftShadow.current.style.opacity = String(amount * (progress < 0.5 ? 1 : 0.35));
    if (rightShadow.current)
      rightShadow.current.style.opacity = String(amount * (progress > 0.5 ? 1 : 0.35));
  }, []);

  const handleOf = useCallback(async (id: number, signal: AbortSignal) => {
    for (let attempt = 0; attempt < 30 && !signal.aborted; attempt += 1) {
      const handle = handles.current.get(id);
      if (handle) return handle;
      await nextFrame();
    }
    return null;
  }, []);

  const removeLeaf = useCallback((id: number) => {
    setLeaves((current) => current.filter((leaf) => leaf.id !== id));
    registrars.current.delete(id);
  }, []);

  /** Turns a mounted leaf from where it rests to the other side. */
  const turn = useCallback(
    async (
      id: number,
      direction: 'forward' | 'back',
      duration: number,
      signal: AbortSignal,
      hooks: { onStart?: () => void; onEnd?: () => void; from?: number } = {},
    ) => {
      const handle = await handleOf(id, signal);
      if (!handle || signal.aborted) return;
      topZ.current += 0.25;
      handle.lift(topZ.current);
      hooks.onStart?.();
      const from = hooks.from ?? (direction === 'forward' ? 0 : 1);
      const to = direction === 'forward' ? 1 : 0;
      await animate(
        duration,
        (t) => {
          const progress = from + (to - from) * easeTurn(t);
          handle.set(progress);
          shadows(progress);
        },
        signal,
      );
      if (signal.aborted) return;
      shadows(to);
      hooks.onEnd?.();
      removeLeaf(id);
    },
    [handleOf, removeLeaf, shadows],
  );

  const startRun = useCallback(() => {
    runRef.current?.abort();
    const controller = new AbortController();
    runRef.current = controller;
    return controller.signal;
  }, []);

  /** Cover, two riffled leaves, and the book lies open on page 19. */
  const open = useCallback(async () => {
    const signal = startRun();
    handles.current.clear();
    registrars.current.clear();
    topZ.current = 1;
    setFocusPage(false);
    setRightPage(OPENING_RIGHT_PAGE);
    setLeft(OPENING_RIGHT_PAGE + 1);
    setRight(null);
    setLeaves(closedLeaves());
    setLifted(false);

    if (reducedMotion) {
      setLifted(true);
      setLeaves([]);
      setRight(OPENING_RIGHT_PAGE);
      setPhase('open');
      onOpenedRef.current();
      return;
    }

    setPhase('opening');
    setBusy(true);
    await nextFrame();
    await wait(900, signal); // the book rises and settles
    setLifted(true);
    const cover = turn(1, 'forward', 1500, signal, { onEnd: () => setRight('endpaper') });
    await wait(1000, signal);
    const [first, second] = OPENING_LEAVES;
    const riffleA = turn(2, 'forward', 950, signal, { onEnd: () => setRight(first.back) });
    await wait(420, signal);
    const riffleB = turn(3, 'forward', 1150, signal, { onEnd: () => setRight(second.back) });
    await Promise.all([cover, riffleA, riffleB]);
    if (signal.aborted) return;
    setBusy(false);
    setPhase('open');
    if (compact) setFocusPage(true);
    onOpenedRef.current();
  }, [compact, reducedMotion, startRun, turn]);

  // Open once the spread is decoded; keep the book closed if it cannot be shown.
  useEffect(() => {
    if (phase !== 'loading') return undefined;
    if (spreadReady) {
      void open();
      return undefined;
    }
    if (spreadFailed) {
      setPhase('closed');
      return undefined;
    }
    const timer = window.setTimeout(() => setPhase('closed'), PAGE_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [phase, spreadReady, spreadFailed, open]);

  // The book still offers its ayah when it stays closed, and the recitation still comes.
  useEffect(() => {
    if (phase !== 'closed') return undefined;
    if (import.meta.env.DEV) {
      console.warn(
        '[landing] Mushaf pages unavailable: run `npm run assets:landing` (see README).',
      );
    }
    const timer = window.setTimeout(() => onOpenedRef.current(), 1200);
    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => () => runRef.current?.abort(), []);

  /** Mounts a leaf for a turn starting at rest (`initial`) and returns its id. */
  const mountLeaf = useCallback((front: number, back: number, initial: 0 | 1) => {
    nextId.current += 1;
    const id = nextId.current;
    topZ.current = 1;
    setLeaves([{ id, kind: 'paper', front, back, z: topZ.current, initial }]);
    return id;
  }, []);

  const turnPage = useCallback(
    async (direction: 'forward' | 'back', from?: number, existingId?: number) => {
      const page = rightPageRef.current;
      if (direction === 'forward' ? !canTurnForward(page) : !canTurnBack(page)) return;
      const signal = startRun();
      setBusy(true);
      const id =
        existingId ??
        (direction === 'forward' ? mountLeaf(page + 1, page + 2, 0) : mountLeaf(page - 1, page, 1));
      const duration = reducedMotion
        ? 0
        : TURN_MS * (from === undefined ? 1 : direction === 'forward' ? 1 - from : from);
      await turn(id, direction, duration, signal, {
        from,
        onStart: () => (direction === 'forward' ? setLeft(page + 3) : setRight(page - 2)),
        onEnd: () => {
          if (direction === 'forward') {
            setRight(page + 2);
            setRightPage(page + 2);
          } else {
            setLeft(page - 1);
            setRightPage(page - 2);
          }
        },
      });
      if (!signal.aborted) setBusy(false);
    },
    [mountLeaf, reducedMotion, startRun, turn],
  );

  /* ----- Dragging a page: towards the right turns forward, towards the left turns back. ----- */
  const drag = useRef<{
    x: number;
    width: number;
    direction: 'forward' | 'back' | null;
    id: number | null;
    progress: number;
  } | null>(null);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (phase !== 'open' || busy || reducedMotion || event.button !== 0) return;
    const width = event.currentTarget.getBoundingClientRect().width;
    drag.current = { x: event.clientX, width, direction: null, id: null, progress: 0 };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.x;
    if (state.direction === null) {
      if (Math.abs(dx) < 8) return;
      const direction = dx > 0 ? 'forward' : 'back';
      const page = rightPageRef.current;
      if (direction === 'forward' ? !canTurnForward(page) : !canTurnBack(page)) {
        drag.current = null;
        return;
      }
      state.direction = direction;
      state.id =
        direction === 'forward' ? mountLeaf(page + 1, page + 2, 0) : mountLeaf(page - 1, page, 1);
      if (direction === 'forward') setLeft(page + 3);
      else setRight(page - 2);
    }
    const travel = Math.min(1, Math.abs(dx) / (state.width * 0.85));
    state.progress = state.direction === 'forward' ? travel : 1 - travel;
    const handle = state.id === null ? undefined : handles.current.get(state.id);
    handle?.set(state.progress);
    shadows(state.progress);
  };

  const onPointerUp = () => {
    const state = drag.current;
    drag.current = null;
    if (!state?.direction || state.id === null) return;
    const done = state.direction === 'forward' ? state.progress > 0.3 : state.progress < 0.7;
    const page = rightPageRef.current;
    if (done) {
      void turnPage(state.direction, state.progress, state.id);
      return;
    }
    // Let go too early: the page falls back where it was.
    const signal = startRun();
    setBusy(true);
    const back = state.direction === 'forward' ? 'back' : 'forward';
    void turn(state.id, back, TURN_MS * 0.5, signal, {
      from: state.progress,
      onEnd: () => (state.direction === 'forward' ? setLeft(page + 1) : setRight(page)),
    }).then(() => {
      if (!signal.aborted) setBusy(false);
    });
  };

  const isOpen = phase === 'open';
  const leftPage = rightPage + 1;

  return (
    <figure
      aria-label={
        isOpen
          ? t('mushaf.spread', {
              right: formatNumber(rightPage, language),
              left: formatNumber(leftPage, language),
            })
          : t('mushaf.closed')
      }
      className="relative mx-auto flex w-fit flex-col items-center [--page-w:min(86vw,360px)] sm:[--page-w:min(40vw,290px)] lg:[--page-w:min(23.5vw,330px)] 2xl:[--page-w:350px]"
    >
      {/* Warm light behind the book, breathing slowly. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-[22%] animate-mushaf-glow rounded-full bg-[radial-gradient(closest-side,rgb(212_171_88/0.24),rgb(212_171_88/0.07)_55%,transparent)] motion-reduce:animate-none"
      />

      {/* The frame: one page wide on phones (the camera moves over the spread), two from `sm`. */}
      <div
        className="relative w-[var(--page-w)] overflow-hidden sm:w-[calc(var(--page-w)*2)] sm:overflow-visible"
        style={{ height: `calc(var(--page-w) * ${PAGE_RATIO} + 2.5rem)` }}
      >
        <div
          dir="ltr"
          className={cn(
            'absolute top-5 left-0 w-[calc(var(--page-w)*2)] transition-transform duration-[1100ms] ease-[cubic-bezier(0.5,0,0.2,1)] motion-reduce:transition-none',
            compact && (focusPage ? '-translate-x-1/2' : '-translate-x-1/4 scale-50'),
          )}
        >
          <div className="animate-mushaf-rise perspective-[2600px] perspective-origin-[50%_0%] motion-reduce:animate-none">
            <div
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className={cn(
                'relative w-[calc(var(--page-w)*2)] touch-pan-y transition-transform duration-[1600ms] ease-[cubic-bezier(0.55,0,0.2,1)] select-none transform-3d motion-reduce:transition-none',
                isOpen && !busy && 'cursor-grab active:cursor-grabbing',
              )}
              style={{
                height: `calc(var(--page-w) * ${PAGE_RATIO})`,
                transform: `translateX(${lifted ? '0px' : 'calc(var(--page-w) / 2)'}) rotateX(12deg)`,
              }}
            >
              {/* Its shadow on the surface it rests on. */}
              <div
                aria-hidden
                className={cn(
                  'pointer-events-none absolute -bottom-[6%] h-[12%] rounded-[50%] bg-black/60 blur-2xl transition-[left,right] duration-[1600ms]',
                  lifted ? 'inset-x-[4%]' : 'right-[52%] left-[2%]',
                )}
              />

              {/* Back cover board under the unread pages; front cover board under the read ones once turned. */}
              <div
                aria-hidden
                className="absolute -top-[1.6%] left-[-2.4%] h-[103.2%] w-[52.4%] rounded-s-[0.35rem] bg-binding shadow-[0_18px_40px_-12px_rgb(0_0_0/0.7)]"
              />
              <div
                aria-hidden
                className={cn(
                  'absolute -top-[1.6%] right-[-2.4%] h-[103.2%] w-[52.4%] rounded-e-[0.35rem] bg-binding shadow-[0_18px_40px_-12px_rgb(0_0_0/0.7)] transition-opacity duration-300',
                  right === null && 'opacity-0',
                )}
              />

              {/* The unread pages: a thick block (page 20 of 604). */}
              <div className="absolute inset-y-0 left-0 w-1/2 shadow-[-1px_1px_0_var(--vellum-shade),-2px_2px_0_var(--vellum),-3px_3px_0_var(--vellum-shade),-4px_4px_0_var(--vellum),-5px_5px_0_var(--vellum-shade),-6px_6px_0_var(--vellum),-7px_7px_0_var(--vellum-shade)]">
                <MushafPage face={left} side="left" />
                <div
                  ref={leftShadow}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_left,rgb(20_12_0/0.55),transparent_60%)] opacity-0"
                />
              </div>

              {/* The read pages: only nineteen, a thin block. */}
              <div
                className={cn(
                  'absolute inset-y-0 right-0 w-1/2 shadow-[1px_1px_0_var(--vellum-shade),2px_2px_0_var(--vellum)] transition-opacity duration-300',
                  right === null && 'opacity-0',
                )}
              >
                <MushafPage face={right} side="right" />
                <div
                  ref={rightShadow}
                  aria-hidden
                  className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(20_12_0/0.55),transparent_60%)] opacity-0"
                />
              </div>

              {leaves.map((leaf) =>
                leaf.kind === 'cover' ? (
                  <CoverLeaf
                    key={leaf.id}
                    z={leaf.z}
                    initial={leaf.initial}
                    register={registrar(leaf.id)}
                    outside={<MushafCover />}
                    inside={<MushafEndpaper />}
                  />
                ) : (
                  <PaperLeaf
                    key={leaf.id}
                    z={leaf.z}
                    initial={leaf.initial}
                    front={leaf.front}
                    back={leaf.back}
                    register={registrar(leaf.id)}
                  />
                ),
              )}
            </div>
          </div>
        </div>
      </div>

      <figcaption className="mt-4 flex flex-col items-center gap-4">
        <div
          dir="ltr"
          className={cn(
            'flex h-10 items-center gap-1.5 transition-opacity duration-500',
            !isOpen && 'pointer-events-none opacity-0',
          )}
        >
          <BookButton
            label={t('mushaf.next')}
            onClick={() => void turnPage('forward')}
            disabled={!isOpen || busy || !canTurnForward(rightPage)}
          >
            <ChevronLeft aria-hidden className="size-4" />
          </BookButton>
          <span
            className="min-w-20 text-center text-sm text-binding-foreground/70 tabular-nums"
            aria-live="polite"
          >
            {t('mushaf.pages', {
              right: formatNumber(rightPage, language),
              left: formatNumber(leftPage, language),
            })}
          </span>
          <BookButton
            label={t('mushaf.previous')}
            onClick={() => void turnPage('back')}
            disabled={!isOpen || busy || !canTurnBack(rightPage)}
          >
            <ChevronRight aria-hidden className="size-4" />
          </BookButton>
          <span aria-hidden className="mx-1 h-5 w-px bg-binding-foreground/15" />
          <BookButton label={t('mushaf.replay')} onClick={() => void open()} disabled={busy}>
            <RotateCcw aria-hidden className="size-4" />
          </BookButton>
          {compact && (
            <BookButton
              label={focusPage ? t('mushaf.showSpread') : t('mushaf.showPage')}
              onClick={() => setFocusPage((value) => !value)}
              disabled={busy}
              pressed={focusPage}
            >
              {focusPage ? (
                <Columns2 aria-hidden className="size-4" />
              ) : (
                <Square aria-hidden className="size-4" />
              )}
            </BookButton>
          )}
        </div>

        <p
          lang="ar"
          dir="rtl"
          className={cn(
            'max-w-[34rem] px-2 text-center font-quran text-lg leading-[2] text-balance text-binding-foreground/90 transition-[color,text-shadow] duration-700 sm:text-xl',
            reciting && 'text-binding-foreground [text-shadow:0_0_1.2em_rgb(212_171_88/0.45)]',
          )}
        >
          ﴿{RECITED_AYAH.text}﴾
          <span className="ms-2 font-sans text-sm text-gilt">{RECITED_AYAH.marker}</span>
        </p>
      </figcaption>
    </figure>
  );
}

function BookButton({
  label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
      className="inline-flex size-10 items-center justify-center rounded-full text-binding-foreground/80 transition-colors hover:bg-binding-foreground/8 hover:text-binding-foreground focus-visible:ring-2 focus-visible:ring-gilt focus-visible:outline-none disabled:opacity-35"
    >
      {children}
    </button>
  );
}
