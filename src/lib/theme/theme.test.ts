import { describe, expect, it } from 'vitest';

import { applyThemeToDocument, isThemePreference, resolveTheme } from './theme';

describe('theme', () => {
  it('resolves explicit preferences as-is and "system" from the OS', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('validates preferences', () => {
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('sepia')).toBe(false);
  });

  it('applies the dark class, data attribute and color-scheme', () => {
    const root = document.createElement('html');

    applyThemeToDocument('dark', root);
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.dataset.theme).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');

    applyThemeToDocument('light', root);
    expect(root.classList.contains('dark')).toBe(false);
  });
});
