/** Locale-aware number formatting (uses the UI language, so Arabic gets Arabic digits). */

export function formatNumber(value: number, language: string): string {
  return new Intl.NumberFormat(language).format(value);
}

/**
 * A percentage the API already computed, on its 0–100 scale (e.g. `66.67`),
 * shown as returned: up to 2 decimals, never re-rounded to a whole number.
 */
export function formatPercent(value: number, language: string): string {
  return new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 2 }).format(
    value / 100,
  );
}

/**
 * Share of `part` in `total` as a percentage. A non-zero share under 1% keeps
 * one decimal so it never reads as "0%"; a zero total gives 0%.
 */
export function formatShare(part: number, total: number, language: string): string {
  const ratio = total > 0 ? part / total : 0;
  const fractionDigits = ratio > 0 && ratio < 0.01 ? 1 : 0;
  return new Intl.NumberFormat(language, {
    style: 'percent',
    maximumFractionDigits: fractionDigits,
  }).format(ratio);
}
