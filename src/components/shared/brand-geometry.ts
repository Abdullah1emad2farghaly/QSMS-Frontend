/**
 * QSMS brand geometry — the single source of the logo's paths (64-unit grid).
 * The SVG files in public/brand/ are generated from the same values (BRAND.md).
 *
 * The mark: a halqa (study circle, the ring) around a nuqta (the calligrapher's
 * rhombic dot, the unit Arabic script is measured in). The ring opens where a
 * qalam stroke passes through it, which makes it the Q of QSMS.
 */
export const MARK = {
  ring: 'M41.53 50.71A21 21 0 1 1 50.71 41.53',
  tail: 'M43.31 38.36L57.95 53L49.89 54.84L38.36 43.31Z',
  nuqta: 'M32 24.5L39.5 32L32 39.5L24.5 32Z',
  stroke: 7,
} as const;

/** Heavier cut of the mark for 24 px and below (favicon, app icon). */
export const MARK_SMALL = {
  ring: 'M39.93 49.81A19.5 19.5 0 1 1 49.81 39.93',
  tail: 'M43.38 36.88L58.16 51.66L48.26 54.77L36.88 43.38Z',
  nuqta: 'M32 24L40 32L32 40L24 32Z',
  stroke: 9.5,
} as const;

/** S, M, S of the wordmark: monoline strokes of the ring's weight, drawn on the same grid. */
export const WORDMARK_LETTERS = [
  'M90.6 15.48A10.5 10.5 0 1 0 82 32A10.5 10.5 0 1 1 73.4 48.52',
  'M108.5 56.5V11L123.5 40L138.5 11V56.5',
  'M173.6 15.48A10.5 10.5 0 1 0 165 32A10.5 10.5 0 1 1 156.4 48.52',
] as const;

/** Width of the wordmark's viewBox (height 64). */
export const WORDMARK_WIDTH = 182;
