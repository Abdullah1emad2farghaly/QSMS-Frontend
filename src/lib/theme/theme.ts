export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const;

/** What the user chose. `system` follows the OS setting. */
export type ThemePreference = (typeof THEME_PREFERENCES)[number];
/** What is actually applied to the document. */
export type ResolvedTheme = 'light' | 'dark';

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'system';
export const DARK_MODE_MEDIA_QUERY = '(prefers-color-scheme: dark)';

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return preference;
}

/**
 * Applies the resolved theme to `<html>`: the `dark` class drives Tailwind's
 * `dark:` variant and the token overrides in `theme.css`; `color-scheme`
 * themes native controls and scrollbars.
 */
export function applyThemeToDocument(
  theme: ResolvedTheme,
  root: HTMLElement = document.documentElement,
): void {
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
}
