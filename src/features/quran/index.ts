/**
 * Public API of the "quran" feature: the Quran structure as reference data
 * (`GET /quran/surahs`), shared by every feature that names a surah.
 */
export { SurahName } from './components/SurahName';
export { SurahPicker } from './components/SurahPicker';
export { useSurahs } from './hooks/useSurahs';
export type { Surah } from './types/quran.types';
