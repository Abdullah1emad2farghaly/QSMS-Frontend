/*
 * The shape of a turning leaf. A leaf is a chain of `strips` vertical strips
 * hinged one to the next, from the spine (strip 0) to the free edge. Each strip
 * is rotated about the Y axis relative to the previous one, so the chain bends
 * like paper: as a reader lifts a page by its edge, the edge leads; as the page
 * falls on the other side, the edge trails.
 *
 * `progress` runs 0 → 1: 0 is the leaf flat on the left half (unturned), 1 flat
 * on the right half (turned). A turn back simply runs the same shape 1 → 0.
 */

export interface CurlOptions {
  /** Number of strips in the chain. */
  strips: number;
  /** How far (degrees) the free edge leads or trails the spine at most. 0: a rigid board. */
  lift: number;
  /** A gentle bow of the whole sheet mid-turn (degrees at the free edge). */
  bow: number;
}

export const SOFT_PAGE: CurlOptions = { strips: 12, lift: 38, bow: 14 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Absolute angle of every strip (degrees, 0…180), spine first. Every strip is at
 * 0 when `progress` is 0 and at 180 when it is 1, whatever the options.
 */
export function stripAngles(progress: number, { strips, lift, bow }: CurlOptions): number[] {
  const p = clamp(progress, 0, 1);
  const base = 180 * p;
  // Leads while lifting (first half), trails while falling (second half); zero at both ends.
  const lead = lift * Math.sin(2 * Math.PI * p);
  const sheetBow = bow * Math.sin(Math.PI * p);
  const angles: number[] = [];
  for (let index = 0; index < strips; index += 1) {
    const s = strips === 1 ? 1 : index / (strips - 1);
    const weight = s ** 1.6;
    angles.push(clamp(base + (lead + sheetBow) * weight, 0, 180));
  }
  return angles;
}

/** Rotation of each strip relative to the one before it (what each nested element applies). */
export function relativeAngles(absolute: readonly number[]): number[] {
  return absolute.map((angle, index) => angle - (index === 0 ? 0 : (absolute[index - 1] ?? 0)));
}

/**
 * How dark a strip face is: a face turned edge-on to the light darkens; the
 * front (seen while the leaf is on the left) and the back are lit from the
 * same side, so both follow the strip's tilt.
 */
export function stripShade(angle: number): number {
  return 0.34 * Math.sin((angle * Math.PI) / 180) ** 1.4;
}

/** Shadow the lifted leaf casts on the page beneath it, near the spine (0…1). */
export function castShadow(progress: number): number {
  return Math.sin(Math.PI * clamp(progress, 0, 1));
}

/** A turn's easing: a slow lift, a quicker crossing, a soft landing. */
export function easeTurn(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}
