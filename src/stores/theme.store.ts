import { create } from 'zustand';
import { devtools, persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';
import { DEFAULT_THEME_PREFERENCE, type ResolvedTheme, type ThemePreference } from '@/lib/theme';

interface ThemeState {
  /** Persisted user choice. */
  preference: ThemePreference;
  /** Derived at runtime by ThemeProvider (not persisted). */
  resolvedTheme: ResolvedTheme;
  setPreference: (preference: ThemePreference) => void;
  setResolvedTheme: (resolvedTheme: ResolvedTheme) => void;
}

/**
 * Global UI preference store — the reference example of a global Zustand store.
 * Conventions: one store per concern, `<name>.store.ts`, hook named `use<Name>Store`,
 * consumers subscribe with selectors, only durable fields are persisted.
 */
export const useThemeStore = create<ThemeState>()(
  devtools(
    persist(
      (set) => ({
        preference: DEFAULT_THEME_PREFERENCE,
        resolvedTheme: 'light',
        setPreference: (preference) => set({ preference }, false, 'theme/setPreference'),
        setResolvedTheme: (resolvedTheme) =>
          set({ resolvedTheme }, false, 'theme/setResolvedTheme'),
      }),
      {
        name: STORAGE_KEYS.THEME,
        partialize: (state) => ({ preference: state.preference }),
      },
    ),
    { name: 'theme', enabled: import.meta.env.DEV },
  ),
);
