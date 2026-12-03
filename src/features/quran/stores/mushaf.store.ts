import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { STORAGE_KEYS } from '@/constants/storage-keys';

/** Text sizes of the reader, smallest first. */
export const MUSHAF_TEXT_SIZES = [
  'text-2xl',
  'text-[1.7rem]',
  'text-3xl',
  'text-[2.2rem]',
  'text-4xl',
] as const;
const DEFAULT_SIZE = 2;

export interface ReadingPlace {
  surah: number;
  ayah: number;
}

interface MushafState {
  /** Index in MUSHAF_TEXT_SIZES. */
  textSize: number;
  /** The last ayah opened in the reader on this browser (never sent anywhere). */
  lastRead: ReadingPlace | null;
  larger: () => void;
  smaller: () => void;
  setLastRead: (place: ReadingPlace) => void;
}

/** Reader preferences, kept per browser (client state, not server data). */
export const useMushafStore = create<MushafState>()(
  persist(
    (set) => ({
      textSize: DEFAULT_SIZE,
      lastRead: null,
      larger: () =>
        set((state) => ({
          textSize: Math.min(MUSHAF_TEXT_SIZES.length - 1, state.textSize + 1),
        })),
      smaller: () => set((state) => ({ textSize: Math.max(0, state.textSize - 1) })),
      setLastRead: (place) => set({ lastRead: place }),
    }),
    {
      name: STORAGE_KEYS.MUSHAF,
      partialize: (state) => ({ textSize: state.textSize, lastRead: state.lastRead }),
    },
  ),
);

/** The text-size class for an index, kept within the known sizes. */
export function mushafTextSize(index: number): string {
  return (
    MUSHAF_TEXT_SIZES[Math.min(MUSHAF_TEXT_SIZES.length - 1, Math.max(0, index))] ?? 'text-3xl'
  );
}
