import { useQuery } from '@tanstack/react-query';

import { STALE_TIME } from '@/lib/query';

import { quranApi } from '../api/quran.api';
import { quranKeys } from '../constants/query-keys';

/** Every surah (`GET /quran/surahs`), loaded once. */
export function useSurahs() {
  return useQuery({
    queryKey: quranKeys.surahs(),
    queryFn: quranApi.surahs,
    staleTime: STALE_TIME.static,
  });
}

/** The surah of a number, once the list is loaded (undefined until then or when unknown). */
export function useSurah(number: number) {
  const surahs = useSurahs();
  return surahs.data?.find((surah) => surah.number === number);
}
