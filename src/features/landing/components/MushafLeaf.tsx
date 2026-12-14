import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/lib/utils/cn';

import { relativeAngles, SOFT_PAGE, stripAngles, stripShade } from '../utils/page-curl';
import { paperBackground } from '../utils/paper';
import { Gutter } from './MushafPage';

/**
 * What the book's choreography drives on a leaf, once per frame, without
 * re-rendering React: `set` places it (0 = flat on the left, 1 = flat on the
 * right), `lift` puts it above everything that has turned before it.
 */
export interface LeafHandle {
  set: (progress: number) => void;
  lift: (z: number) => void;
}

interface LeafProps {
  z: number;
  /** Where it starts: 0 resting on the left, 1 on the right. */
  initial: 0 | 1;
  register: (handle: LeafHandle | null) => void;
}

const STRIPS = SOFT_PAGE.strips;

/**
 * A paper leaf: a chain of strips hinged one inside the next, from the spine
 * to the free edge, so it bends as it turns (see utils/page-curl). Each strip
 * shows its slice of the front page and, turned over, of the back page, and
 * darkens as it stands up to the light.
 */
export function PaperLeaf({
  front,
  back,
  z,
  initial,
  register,
}: LeafProps & { front: number | null; back: number | null }) {
  const strips = useRef<(HTMLDivElement | null)[]>([]);
  const shades = useRef<(HTMLDivElement | null)[]>([]);
  const zRef = useRef(z);

  useEffect(() => {
    const set = (progress: number) => {
      const angles = stripAngles(progress, SOFT_PAGE);
      const relative = relativeAngles(angles);
      relative.forEach((angle, index) => {
        const strip = strips.current[index];
        if (!strip) return;
        strip.style.transform =
          index === 0
            ? `translateZ(${zRef.current}px) rotateY(${angle}deg)`
            : `rotateY(${angle}deg)`;
        const shade = shades.current[index];
        if (shade) shade.style.opacity = String(stripShade(angles[index] ?? 0));
      });
    };
    set(initial);
    register({
      set,
      lift: (next) => {
        zRef.current = next;
      },
    });
    return () => register(null);
  }, [initial, register]);

  // Strip 0 is at the spine; strip k shows the slice k strips in from the spine.
  // On the front (a left page) that is counted from the page's right edge; on the
  // back (a right page) from its left edge.
  let chain: ReactNode = null;
  for (let index = STRIPS - 1; index >= 0; index -= 1) {
    const frontSlice = STRIPS - 1 - index;
    chain = (
      <div
        ref={(element) => {
          strips.current[index] = element;
        }}
        className={cn(
          'absolute top-0 h-full origin-right transform-3d',
          // Each strip overlaps the next by half a pixel, so no seam shows between them.
          index === 0
            ? 'right-0 w-[calc(var(--page-w)/12+0.5px)]'
            : 'right-[calc(100%-0.5px)] w-full',
        )}
      >
        <div
          className="absolute inset-0 bg-vellum backface-hidden"
          style={paperBackground(front, STRIPS, frontSlice)}
        >
          {index === 0 && <Gutter side="left" />}
        </div>
        <div
          className="absolute inset-0 transform-[rotateY(180deg)] bg-vellum backface-hidden"
          style={paperBackground(back, STRIPS, index)}
        >
          {index === 0 && <Gutter side="right" />}
        </div>
        <div
          ref={(element) => {
            shades.current[index] = element;
          }}
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[#2a1d08] opacity-0"
        />
        {chain}
      </div>
    );
  }

  return <div className="absolute top-0 left-0 h-full w-1/2 transform-3d">{chain}</div>;
}

/** The cover: a rigid board, turned whole about the spine. */
export function CoverLeaf({
  outside,
  inside,
  z,
  initial,
  register,
}: LeafProps & { outside: ReactNode; inside: ReactNode }) {
  const board = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const zRef = useRef(z);

  useEffect(() => {
    const set = (progress: number) => {
      const angle = 180 * progress;
      if (board.current)
        board.current.style.transform = `translateZ(${zRef.current}px) rotateY(${angle}deg)`;
      if (shade.current) shade.current.style.opacity = String(stripShade(angle) * 0.8);
    };
    set(initial);
    register({
      set,
      lift: (next) => {
        zRef.current = next;
      },
    });
    return () => register(null);
  }, [initial, register]);

  return (
    <div
      ref={board}
      className="absolute -top-[1.6%] left-[-2.4%] h-[103.2%] w-[52.4%] origin-right transform-3d"
    >
      <div className="absolute inset-0 backface-hidden">{outside}</div>
      <div className="absolute inset-0 transform-[rotateY(180deg)] backface-hidden">{inside}</div>
      <div
        ref={shade}
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-s-[0.35rem] bg-black opacity-0"
      />
    </div>
  );
}
