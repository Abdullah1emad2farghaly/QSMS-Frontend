import type { CSSProperties } from 'react';

import { mushafPageUrl } from '../constants/mushaf';

/** A fine paper grain, rendered once by the browser from this SVG. */
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.42 0 0 0 0 0.33 0 0 0 0 0.18 0 0 0 0.11 0'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>",
)}")`;

/**
 * Background layers for a whole page, or for strip `stripFromLeft` of `strips`
 * (counted from the page's left edge). Strips are sized on the page width
 * (`--page-w`), so a strip shows exactly its slice of the page at rest.
 */
export function paperBackground(page: number | null, strips = 1, stripFromLeft = 0): CSSProperties {
  const url = page === null ? '' : mushafPageUrl(page);
  if (!url) return { backgroundImage: GRAIN, backgroundSize: '180px 180px' };
  const whole = strips === 1;
  return {
    backgroundImage: `url("${url}"), ${GRAIN}`,
    backgroundSize: `${whole ? '100%' : 'var(--page-w)'} auto, 180px 180px`,
    backgroundPosition: `${whole ? '0px' : `calc(var(--page-w) * ${-stripFromLeft} / ${strips})`} 50%, ${-stripFromLeft * 37}px 0`,
    backgroundRepeat: 'no-repeat, repeat',
    backgroundBlendMode: 'multiply, normal',
  };
}
