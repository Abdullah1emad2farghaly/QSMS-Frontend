import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';

interface ShellState {
  /** Desktop sidebar shows icons only. Persisted per browser. */
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}

/** App shell UI preferences (global client state, not server data). */
export const useShellStore = create<ShellState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
    }),
    {
      name: STORAGE_KEYS.SHELL,
      partialize: (state) => ({ sidebarCollapsed: state.sidebarCollapsed }),
    },
  ),
);
