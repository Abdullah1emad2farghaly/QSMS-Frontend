/** The Quran structure is the same for every school and never changes. */
export const quranKeys = {
  surahs: () => ['quran', 'surahs'] as const,
  /** One block of 100 ayahs of a surah: shared by the surah and the page views. */
  ayahBlock: (surah: number, block: number) => ['quran', 'ayahs', surah, block] as const,
  ayah: (surah: number, ayah: number) => ['quran', 'ayah', surah, ayah] as const,
  page: (page: number) => ['quran', 'page', page] as const,
  juz: () => ['quran', 'juz'] as const,
  quarters: () => ['quran', 'quarters'] as const,
  dataset: () => ['quran', 'dataset'] as const,
};
