import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

import { periodProblem, type PeriodValue } from '@/features/reports';

import { DEFAULT_PERIOD, readPeriod } from '../utils/report-query';

/**
 * A report's period and page, kept in the address (so a report can be
 * reloaded and shared, and opened from another one for the same period).
 * Changing the period returns to the first page.
 */
export function useReportPeriod() {
  const [params, setParams] = useSearchParams();
  const value = useMemo(() => readPeriod(params), [params]);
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
    (patch: Partial<PeriodValue>) =>
      write((next) => {
        const merged = { ...readPeriod(next), ...patch };
        if (merged.period === DEFAULT_PERIOD) next.delete('period');
        else next.set('period', merged.period);
        if (merged.period === 'CUSTOM' && merged.startDate) next.set('from', merged.startDate);
        else next.delete('from');
        if (merged.period === 'CUSTOM' && merged.endDate) next.set('to', merged.endDate);
        else next.delete('to');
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

  return { value, update, page, setPage, problem: periodProblem(value) };
}
