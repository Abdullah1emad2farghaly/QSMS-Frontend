import { useQueries, useQuery } from '@tanstack/react-query';

import { STALE_TIME } from '@/lib/query';

import { quranApi } from '../api/quran.api';
import { quranKeys } from '../constants/query-keys';
import type { QuranAyah } from '../types/quran.types';
import { pageBlocks, surahBlocks, type AyahBlock } from '../utils/mushaf';
import { useSurahs } from './useSurahs';

/** The state of several blocks of ayahs read together. */
export interface AyahsQuery {
  data: QuranAyah[] | undefined;
  error: unknown;
  isError: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
}

/** Blocks of 100 ayahs, each cached on its own (shared by the surah and page views). */
function useAyahBlocks(blocks: readonly AyahBlock[], enabled: boolean): AyahsQuery {
  return useQueries({
    queries: blocks.map(({ surah, block }) => ({
      queryKey: quranKeys.ayahBlock(surah, block),
      queryFn: () => quranApi.surahAyahs(surah, block),
      staleTime: STALE_TIME.static,
      enabled,
    })),
    combine: (results) => {
      const failed = results.find((result) => result.isError);
      const complete = enabled && results.length > 0 && results.every((result) => result.data);
      return {
        data: complete ? results.flatMap((result) => result.data?.items ?? []) : undefined,
        error: failed?.error ?? null,
        isError: failed !== undefined,
        isFetching: results.some((result) => result.isFetching),
        refetch: () => Promise.all(results.map((result) => result.refetch())),
      };
    },
  });
}

/** Every ayah of a surah (`GET /quran/surahs/{surah}/ayahs`, block by block), once its size is known. */
export function useSurahAyahs(surah: number) {
  const surahs = useSurahs();
  const count = surahs.data?.find((item) => item.number === surah)?.ayahCount;
  const blocks = count === undefined ? [] : surahBlocks(surah, count);
  const ayahs = useAyahBlocks(blocks, count !== undefined);
  return {
    ...ayahs,
    error: ayahs.error ?? surahs.error,
    isError: ayahs.isError || surahs.isError,
    refetch: () => Promise.all([surahs.refetch(), ayahs.refetch()]),
  };
}

/** A page (`GET /quran/pages/{page}`) and the ayahs on it. */
export function useQuranPage(page: number) {
  const surahs = useSurahs();
  const layout = useQuery({
    queryKey: quranKeys.page(page),
    queryFn: () => quranApi.page(page),
    staleTime: STALE_TIME.static,
  });
  const blocks = layout.data && surahs.data ? pageBlocks(layout.data, surahs.data) : [];
  const ayahs = useAyahBlocks(blocks, blocks.length > 0);
  const queries = [layout, surahs];
  return {
    data: layout.data && ayahs.data ? { page: layout.data, ayahs: ayahs.data } : undefined,
    error: queries.find((query) => query.isError)?.error ?? ayahs.error,
    isError: queries.some((query) => query.isError) || ayahs.isError,
    isFetching: queries.some((query) => query.isFetching) || ayahs.isFetching,
    refetch: () => Promise.all([layout.refetch(), surahs.refetch(), ayahs.refetch()]),
  };
}

/** `GET /quran/juz`, loaded once. */
export function useJuzList() {
  return useQuery({
    queryKey: quranKeys.juz(),
    queryFn: quranApi.juz,
    staleTime: STALE_TIME.static,
  });
}

/** `GET /quran/quarters`, loaded once. */
export function useQuarters() {
  return useQuery({
    queryKey: quranKeys.quarters(),
    queryFn: quranApi.quarters,
    staleTime: STALE_TIME.static,
  });
}

/** `GET /quran/dataset`: the edition and attribution of the text, loaded once. */
export function useQuranDataset() {
  return useQuery({
    queryKey: quranKeys.dataset(),
    queryFn: quranApi.dataset,
    staleTime: STALE_TIME.static,
  });
}

/** Al-Fatiha's blocks hold the basmala text (its first ayah). */
export function useFatihaFirstAyah() {
  return useQuery({
    queryKey: quranKeys.ayahBlock(1, 1),
    queryFn: () => quranApi.surahAyahs(1, 1),
    staleTime: STALE_TIME.static,
    select: (block) => block.items.find((ayah) => ayah.ayah === 1)?.text,
  });
}

/** One ayah (`GET /quran/surahs/{surah}/ayahs/{ayah}`), e.g. to preview where a range starts. */
export function useQuranAyah(point: { surah: number; ayah: number } | null) {
  return useQuery({
    queryKey: quranKeys.ayah(point?.surah ?? 0, point?.ayah ?? 0),
    queryFn: () => quranApi.ayah(point?.surah ?? 0, point?.ayah ?? 0),
    enabled: point !== null,
    staleTime: STALE_TIME.static,
    retry: false,
  });
}

/** A page's layout only (`GET /quran/pages/{page}`), e.g. to preview where it starts. */
export function useQuranPageLayout(page: number | null) {
  return useQuery({
    queryKey: quranKeys.page(page ?? 0),
    queryFn: () => quranApi.page(page ?? 0),
    enabled: page !== null,
    staleTime: STALE_TIME.static,
    retry: false,
  });
}
