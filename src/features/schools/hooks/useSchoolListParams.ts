import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import {
  SCHOOL_STATUSES,
  type SchoolListParams,
  type SchoolSort,
  type SchoolStatus,
} from '../types/school.types';

export const SCHOOL_PAGE_SIZE = 20;
export const SCHOOL_SORTS: readonly SchoolSort[] = [
  '-createdAt',
  'createdAt',
  'name',
  '-name',
  'code',
  '-code',
];
const DEFAULT_SORT: SchoolSort = '-createdAt';

const isSort = (value: string | null): value is SchoolSort =>
  value !== null && (SCHOOL_SORTS as readonly string[]).includes(value);
const isStatus = (value: string): value is SchoolStatus =>
  (SCHOOL_STATUSES as readonly string[]).includes(value);

export type ListFilters = Pick<SchoolListParams, 'search' | 'statuses' | 'areaId' | 'sort'>;

interface ListParamsOptions {
  /** Statuses always sent, whatever the URL says (e.g. PENDING for school requests). */
  fixedStatuses?: readonly SchoolStatus[];
  defaultSort?: SchoolSort;
}

/**
 * The list's search, filters, sort and page live in the URL (shareable, kept
 * on back/forward). Unknown values are ignored, never sent to the API.
 * The organization is NOT part of the URL: it always comes from the session.
 */
export function useSchoolListParams({
  fixedStatuses,
  defaultSort = DEFAULT_SORT,
}: ListParamsOptions = {}) {
  const [searchParams, setSearchParams] = useSearchParams();

  const params = useMemo<SchoolListParams>(() => {
    const page = Number.parseInt(searchParams.get('page') ?? '', 10);
    const sort = searchParams.get('sort');
    return {
      page: Number.isInteger(page) && page > 0 ? page : 1,
      pageSize: SCHOOL_PAGE_SIZE,
      sort: isSort(sort) ? sort : defaultSort,
      search: (searchParams.get('q') ?? '').slice(0, 100),
      statuses: fixedStatuses ?? (searchParams.get('status') ?? '').split(',').filter(isStatus),
      areaId: searchParams.get('area') || null,
    };
  }, [searchParams, fixedStatuses, defaultSort]);

  /** Changing a filter returns to page 1; changing the page keeps the filters. */
  const update = useCallback(
    (patch: Partial<ListFilters> & { page?: number }) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          const set = (key: string, value: string | null) => {
            if (value) next.set(key, value);
            else next.delete(key);
          };
          if (patch.search !== undefined) set('q', patch.search.trim());
          if (patch.statuses !== undefined) set('status', patch.statuses.join(','));
          if (patch.areaId !== undefined) set('area', patch.areaId);
          if (patch.sort !== undefined) set('sort', patch.sort === defaultSort ? null : patch.sort);
          set('page', patch.page !== undefined && patch.page > 1 ? String(patch.page) : null);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams, defaultSort],
  );

  const filtered =
    params.search !== '' ||
    (fixedStatuses === undefined && params.statuses.length > 0) ||
    params.areaId !== null;

  return { params, update, filtered };
}
