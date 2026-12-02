import { useId } from 'react';

import { cn } from '@/lib/utils/cn';

/**
 * Eight-point-star (khatam) lattice, the brand's one decorative element.
 * Each tile draws two overlapping squares (one rotated 45°) joined to the
 * neighbouring tiles, so the stars interlock across the surface. Purely
 * decorative: hidden from assistive technology.
 */
export function GeometricPattern({ className }: { className?: string }) {
  const id = useId();
  const patternId = `${id}-khatam`;

  return (
    <svg
      aria-hidden
      className={cn('pointer-events-none', className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <pattern id={patternId} width="72" height="72" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1" strokeLinejoin="round">
            <rect x="18" y="18" width="36" height="36" />
            <rect x="18" y="18" width="36" height="36" transform="rotate(45 36 36)" />
            <circle cx="36" cy="36" r="7" />
            <path d="M36 10.5V0M36 61.5V72M10.5 36H0M61.5 36H72" />
            <path d="M0 0l8 8M72 0l-8 8M0 72l8-8M72 72l-8-8" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}
