import { cn } from '@/lib/utils/cn';

import { paperBackground } from '../utils/paper';
import { MushafEndpaper } from './MushafArt';

/*
 * Paper. The printed page (KFGQPC's image, untouched) is laid on vellum with
 * multiply, so the ink sits in the paper's grain and tone; the gutter darkens
 * the page toward the spine. Everything here is shared by the static pages and
 * the strips of a turning leaf, so a page looks the same at rest and in motion.
 */

const GUTTER = {
  left: 'bg-[linear-gradient(to_left,rgb(70_48_16/0.32),rgb(70_48_16/0.1)_7%,transparent_22%)]',
  right: 'bg-[linear-gradient(to_right,rgb(70_48_16/0.32),rgb(70_48_16/0.1)_7%,transparent_22%)]',
} as const;

export function Gutter({ side }: { side: 'left' | 'right' }) {
  return <div aria-hidden className={cn('pointer-events-none absolute inset-0', GUTTER[side])} />;
}

export type PageFace = number | 'endpaper' | null;

/** A page at rest: a printed page, the inside of the cover, or blank vellum. */
export function MushafPage({ face, side }: { face: PageFace; side: 'left' | 'right' }) {
  if (face === 'endpaper') return <MushafEndpaper />;
  return (
    <div className="relative size-full overflow-hidden bg-vellum" style={paperBackground(face)}>
      {/* A faint warmth at the head and the foot of the page, as on printed paper. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(130%_90%_at_50%_50%,transparent_62%,rgb(120_90_40/0.12))]"
      />
      <Gutter side={side} />
    </div>
  );
}
