import { describe, expect, it } from 'vitest';

import { phoneDigits, samePhone } from './phone-match';

describe('samePhone', () => {
  it.each([
    ['01001234567'],
    ['+201001234567'],
    ['+20 100 123 4567'],
    ['00201001234567'],
    ['٠١٠٠١٢٣٤٥٦٧'],
  ])('matches %s to +201001234567', (typed) => {
    expect(samePhone('+201001234567', typed)).toBe(true);
  });

  it('does not match another number, or too few digits', () => {
    expect(samePhone('+201001234567', '01001234568')).toBe(false);
    expect(samePhone('+201001234567', '1234567')).toBe(false);
    expect(samePhone('+201001234567', '')).toBe(false);
  });

  it('keeps only the digits of what was typed', () => {
    expect(phoneDigits('+20 (100) 123-4567')).toBe('201001234567');
  });
});
