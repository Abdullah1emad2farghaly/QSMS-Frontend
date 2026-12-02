import { useLayoutEffect, type ReactNode } from 'react';

import { applyThemeToDocument, DARK_MODE_MEDIA_QUERY, resolveTheme } from '@/lib/theme';
import { useThemeStore } from '@/stores/theme.store';

interface ThemeProviderProps {
  children: ReactNode;
}

/**
 * Resolves the persisted preference (light/dark/system) against the OS setting,
 * applies it to `<html>`, and follows OS changes live while in `system` mode.
 * Components read theme state via `useTheme()`; no React context is needed.
 */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const preference = useThemeStore((state) => state.preference);
  const setResolvedTheme = useThemeStore((state) => state.setResolvedTheme);

  useLayoutEffect(() => {
    const media = window.matchMedia(DARK_MODE_MEDIA_QUERY);

    const sync = () => {
      const resolved = resolveTheme(preference, media.matches);
      applyThemeToDocument(resolved);
      setResolvedTheme(resolved);
    };

    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [preference, setResolvedTheme]);

  return <>{children}</>;
}
