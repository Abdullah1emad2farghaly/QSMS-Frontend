import { api } from '@/lib/api';

import {
  AYAHS_PER_REQUEST,
  type QuranAyah,
  type QuranDataset,
  type QuranJuz,
  type QuranPage,
  type QuranQuarter,
  type Surah,
} from '../types/quran.types';

/**
 * Quran structure (Module 21): read-only reference data, readable by every
 * authenticated role (`quran.structure.read`). The text is never localized.
 */
export const quranApi = {
  /** `GET /quran/surahs`: every surah in order (114 items, not paginated). */
  surahs: () => api.get<Surah[]>('/quran/surahs'),

  /**
   * `GET /quran/surahs/{surah}/ayahs`: one block of a surah's ayahs, in order.
   * Block `n` (1-based) holds ayahs 100·(n−1)+1 to 100·n.
   */
  surahAyahs: (surah: number, block: number) =>
    api.getPage<QuranAyah>(`/quran/surahs/${surah}/ayahs`, {
      params: { page: String(block), pageSize: String(AYAHS_PER_REQUEST), sort: 'ayah' },
    }),

  /** `GET /quran/surahs/{surah}/ayahs/{ayah}`: one ayah with its text, page, juz and quarter. */
  ayah: (surah: number, ayah: number) => api.get<QuranAyah>(`/quran/surahs/${surah}/ayahs/${ayah}`),

  /** `GET /quran/pages/{page}`: a page (1–604) with its lines and its first and last ayah. */
  page: (page: number) => api.get<QuranPage>(`/quran/pages/${page}`),

  /** `GET /quran/juz`: the 30 juz with the ayah where each starts. */
  juz: () => api.get<QuranJuz[]>('/quran/juz'),

  /** `GET /quran/quarters`: the 240 quarters with their hizb and starting ayah. */
  quarters: () => api.get<QuranQuarter[]>('/quran/quarters'),

  /** `GET /quran/dataset`: the edition and the attribution of the imported text. */
  dataset: () => api.get<QuranDataset>('/quran/dataset'),
};
