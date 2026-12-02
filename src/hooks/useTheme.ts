import { useCallback } from 'react';

import type { ResolvedTheme, ThemePreference } from '@/lib/theme';
import { useThemeStore } from '@/stores/theme.store';

interface UseThemeResult {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
  /** Flips between explicit light and dark (leaves `system` mode). */
  toggleTheme: () => void;
}

export function useTheme(): UseThemeResult {
  const preference = useThemeStore((state) => state.preference);
  const resolvedTheme = useThemeStore((state) => state.resolvedTheme);
  const setPreference = useThemeStore((state) => state.setPreference);

  const toggleTheme = useCallback(() => {
    setPreference(resolvedTheme === 'dark' ? 'light' : 'dark');
  }, [resolvedTheme, setPreference]);

  return { preference, resolvedTheme, setPreference, toggleTheme };
}
