import { describe, expect, it } from 'vitest';

import { formatNumber, formatPercent, formatShare } from './format-number';

describe('formatNumber', () => {
  it('groups digits for the UI language', () => {
    expect(formatNumber(1250, 'en')).toBe('1,250');
    expect(formatNumber(0, 'en')).toBe('0');
  });
});

describe('formatPercent', () => {
  it('shows an API percentage (0–100) exactly, with its decimals', () => {
    expect(formatPercent(66.67, 'en')).toBe('66.67%');
    expect(formatPercent(11.1, 'en')).toBe('11.1%');
    expect(formatPercent(50, 'en')).toBe('50%');
    expect(formatPercent(0, 'en')).toBe('0%');
    expect(formatPercent(100, 'en')).toBe('100%');
  });

  it('follows the UI language', () => {
    expect(formatPercent(66.67, 'ar')).toBe(
      new Intl.NumberFormat('ar', { style: 'percent', maximumFractionDigits: 2 }).format(0.6667),
    );
  });
});

describe('formatShare', () => {
  it('rounds to a whole percentage', () => {
    expect(formatShare(12, 18, 'en')).toBe('67%');
    expect(formatShare(18, 18, 'en')).toBe('100%');
  });

  it('never shows a non-zero share as 0%', () => {
    expect(formatShare(1, 400, 'en')).toBe('0.3%');
  });

  it('reads 0% when there is nothing to share', () => {
    expect(formatShare(0, 0, 'en')).toBe('0%');
  });
});
