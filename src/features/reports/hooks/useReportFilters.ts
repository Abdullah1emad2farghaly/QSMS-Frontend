import { useCallback, useMemo, useState } from 'react';

import type { AdministrativeUnit } from '@/features/reference-data';
import type { School } from '@/features/schools';

import { DEFAULT_FILTERS, periodProblem, type ReportFilters } from '../utils/report-query';

export const REPORT_PAGE_SIZE = 20;

/**
 * Filter state of one report page. The chosen school and area are kept as the
 * API objects (for their names); only their ids reach the query. Changing a
 * filter returns to the first page.
 */
export function useReportFilters() {
  const [filters, setFilters] = useState<ReportFilters>(DEFAULT_FILTERS);
  const [school, setSchool] = useState<School | null>(null);
  const [area, setArea] = useState<AdministrativeUnit[]>([]);
  const [page, setPage] = useState(1);

  const update = useCallback((patch: Partial<ReportFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  }, []);

  const changeSchool = useCallback(
    (next: School | null) => {
      setSchool(next);
      update({ schoolId: next?.id ?? null });
    },
    [update],
  );

  const changeArea = useCallback(
    (next: AdministrativeUnit[]) => {
      setArea(next);
      update({ administrativeUnitId: next.at(-1)?.id ?? null });
    },
    [update],
  );

  const reset = useCallback(() => {
    setFilters((current) => ({
      ...DEFAULT_FILTERS,
      // The subject of a detailed report is not a filter: it stays.
      studentId: current.studentId,
      groupId: current.groupId,
      teacherId: current.teacherId,
      parentId: current.parentId,
    }));
    setSchool(null);
    setArea([]);
    setPage(1);
  }, []);

  const problem = periodProblem(filters);
  const changed = useMemo(
    () =>
      filters.period !== DEFAULT_FILTERS.period ||
      filters.schoolId !== null ||
      filters.administrativeUnitId !== null,
    [filters],
  );

  return {
    filters,
    update,
    school,
    changeSchool,
    area,
    changeArea,
    page,
    setPage,
    reset,
    problem,
    changed,
  };
}

export type ReportFiltersState = ReturnType<typeof useReportFilters>;
