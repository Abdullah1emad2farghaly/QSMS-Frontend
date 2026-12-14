import { useId } from 'react';

import { cn } from '@/lib/utils/cn';

/**
 * The brand's background treatment: a lattice of nuqtas (rhombic dots), the
 * unit of proportioned script, faded out toward the edges. Where scroll-driven
 * animations are supported it drifts slower than the page.
 */
const DRIFT =
  'motion-safe:supports-[animation-timeline:scroll()]:[animation-name:lattice-drift] motion-safe:supports-[animation-timeline:scroll()]:[animation-timing-function:linear] motion-safe:supports-[animation-timeline:scroll()]:[animation-fill-mode:both] motion-safe:supports-[animation-timeline:scroll()]:[animation-timeline:scroll()]';

export function NuqtaLattice({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg
      aria-hidden
      className={cn(
        'pointer-events-none absolute inset-x-0 -top-[10%] h-[120%] w-full',
        DRIFT,
        className,
      )}
    >
      <defs>
        <pattern id={id} width="30" height="30" patternUnits="userSpaceOnUse">
          <path d="M15 11.5L18.5 15L15 18.5L11.5 15Z" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
