import { api } from '@/lib/api';

import type { Surah } from '../types/quran.types';

/** Quran structure (read-only reference data; SCHOOL_MANAGER among the authorized roles). */
export const quranApi = {
  /** `GET /quran/surahs`: every surah in order (114 items, not paginated). */
  surahs: () => api.get<Surah[]>('/quran/surahs'),
};
