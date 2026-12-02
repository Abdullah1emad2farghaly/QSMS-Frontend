import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import {
  filtersProblem,
  readFilters,
  SUBJECT_PARAM,
  type SchoolReportFilters,
  type SubjectKind,
} from '../utils/school-report-query';

/**
 * The report's filters, page and subject, all in the address (so a report can
 * be reloaded, shared and opened from another report for the same period).
 * Changing anything but the page returns to the first page.
 */
export function useSchoolReportFilters() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const parsedPage = Number.parseInt(params.get('page') ?? '', 10);
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const write = useCallback(
    (change: (next: URLSearchParams) => void) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          change(next);
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const update = useCallback(
    (patch: Partial<SchoolReportFilters>) =>
      write((next) => {
        const merged = { ...readFilters(next), ...patch };
        if (merged.period === 'THIS_MONTH') next.delete('period');
        else next.set('period', merged.period);
        if (merged.period === 'CUSTOM' && merged.startDate) next.set('from', merged.startDate);
        else next.delete('from');
        if (merged.period === 'CUSTOM' && merged.endDate) next.set('to', merged.endDate);
        else next.delete('to');
        if (merged.group) next.set('group', merged.group);
        else next.delete('group');
        next.delete('page');
      }),
    [write],
  );

  const setPage = useCallback(
    (nextPage: number) =>
      write((next) => {
        if (nextPage > 1) next.set('page', String(nextPage));
        else next.delete('page');
      }),
    [write],
  );

  const subject = useCallback(
    (kind: SubjectKind) => params.get(SUBJECT_PARAM[kind]) || null,
    [params],
  );

  const setSubject = useCallback(
    (kind: SubjectKind, id: string | null) =>
      write((next) => {
        if (id) next.set(SUBJECT_PARAM[kind], id);
        else next.delete(SUBJECT_PARAM[kind]);
        next.delete('page');
      }),
    [write],
  );

  return {
    filters,
    update,
    page,
    setPage,
    subject,
    setSubject,
    problem: filtersProblem(filters),
  };
}

export type SchoolReportFiltersState = ReturnType<typeof useSchoolReportFilters>;
