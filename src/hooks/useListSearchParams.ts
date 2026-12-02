import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

interface ListSearchParamsOptions<TSort extends string> {
  /** Sorts the list's endpoint documents; anything else in the URL is ignored. */
  sorts: readonly TSort[];
  defaultSort: TSort;
}

export interface ListSearchParamsPatch<TSort extends string> {
  page?: number;
  sort?: TSort;
  /** Other list parameters, by URL key (`null` or '' removes the key). */
  extra?: Record<string, string | null>;
}

/**
 * Page and sort of a paged list, kept in the URL (shareable, kept on
 * back/forward). Unknown values are ignored, never sent to the API. Changing
 * anything but the page returns to page 1. Other keys (e.g. a status filter)
 * are read with `get` and written through `extra`.
 */
export function useListSearchParams<TSort extends string>({
  sorts,
  defaultSort,
}: ListSearchParamsOptions<TSort>) {
  const [searchParams, setSearchParams] = useSearchParams();

  const { page, sort } = useMemo(() => {
    const parsed = Number.parseInt(searchParams.get('page') ?? '', 10);
    const rawSort = searchParams.get('sort');
    return {
      page: Number.isInteger(parsed) && parsed > 0 ? parsed : 1,
      sort: sorts.find((candidate) => candidate === rawSort) ?? defaultSort,
    };
  }, [searchParams, sorts, defaultSort]);

  const update = useCallback(
    (patch: ListSearchParamsPatch<TSort>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          const set = (key: string, value: string | null) => {
            if (value) next.set(key, value);
            else next.delete(key);
          };
          if (patch.sort !== undefined) set('sort', patch.sort === defaultSort ? null : patch.sort);
          for (const [key, value] of Object.entries(patch.extra ?? {})) set(key, value);
          set('page', patch.page !== undefined && patch.page > 1 ? String(patch.page) : null);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams, defaultSort],
  );

  const get = useCallback((key: string) => searchParams.get(key), [searchParams]);

  return { page, sort, get, update };
}
