/**
 * Public API of the "quran" feature: the Quran structure as reference data
 * (Module 21: surahs, ayahs, pages, juz, quarters, dataset), shared by every
 * feature that names a surah, and the Mushaf reader's building blocks (laid-out
 * text, banners, basmala, reading preferences). Pages that use them belong to
 * the area that shows them.
 */
export { AyahFlow } from './components/AyahFlow';
export { Basmala } from './components/Basmala';
export { SurahBanner } from './components/SurahBanner';
export { SurahName } from './components/SurahName';
export { SurahPicker } from './components/SurahPicker';
export {
  useJuzList,
  useQuarters,
  useQuranAyah,
  useQuranDataset,
  useQuranPage,
  useQuranPageLayout,
  useSurahAyahs,
  type AyahsQuery,
} from './hooks/useMushaf';
export { useSurah, useSurahs } from './hooks/useSurahs';
export { mushafTextSize, useMushafStore, type ReadingPlace } from './stores/mushaf.store';
export type {
  QuranAyah,
  QuranAyahRef,
  QuranJuz,
  QuranPage,
  QuranQuarter,
  Surah,
} from './types/quran.types';
export { QURAN_PAGES, QURAN_SURAHS } from './types/quran.types';
export {
  ayahElementId,
  divisionStarts,
  globalPositionOf,
  pageItems,
  parseAyahRef,
  searchSurahs,
  surahItems,
  type AyahMarks,
  type MushafItem,
} from './utils/mushaf';
