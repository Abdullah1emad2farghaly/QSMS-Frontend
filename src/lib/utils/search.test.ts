import { describe, expect, it } from 'vitest';

import { findMatchRange, matchesSearch, normalizeSearchText } from './search';

describe('search normalization', () => {
  it('ignores case, Latin accents, Arabic diacritics and letter variants', () => {
    expect(normalizeSearchText('Égypte')).toBe('egypte');
    expect(normalizeSearchText('مَدْرَسَةُ الهُدَى')).toBe('مدرسه الهدي');
    expect(normalizeSearchText('أسيوط')).toBe(normalizeSearchText('اسيوط'));
  });

  it('matches every term in any order', () => {
    expect(matchesSearch('الهدي مدرسه', 'مدرسة الهُدى')).toBe(true);
    expect(matchesSearch('cairo giza', 'Cairo', 'Giza governorate')).toBe(true);
    expect(matchesSearch('alex', 'Cairo')).toBe(false);
    expect(matchesSearch('   ', 'anything')).toBe(true);
  });

  it('returns the matched range in original indices, including trailing diacritics', () => {
    const text = 'مدرسة الهُدى';
    const range = findMatchRange(text, 'الهدي');
    expect(range).not.toBeNull();
    const [start, end] = range ?? [0, 0];
    expect(text.slice(start, end)).toBe('الهُدى');
    expect(findMatchRange('Cairo', 'zz')).toBeNull();
  });
});
