import { useQuery } from '@tanstack/react-query';

import { reportsApi, type ParentReport, type TeacherReport } from '@/features/reports';
import { useActiveSchoolId } from '@/features/schools';
import { STALE_TIME } from '@/lib/query';

import { loadEveryPage, schoolReportsApi } from '../api/school-reports.api';
import { schoolReportKeys } from '../constants/query-keys';

/** The active school id, or a placeholder that keeps the queries disabled. */
export function useReportSchool() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/**
 * One report of the ACTIVE school. The key holds the school and the exact
 * query; while another page or filter loads, the previous answer of the SAME
 * report and school stays visible (dimmed), never one of another school.
 */
export function useSchoolReport<TData>(
  kind: string,
  query: Record<string, string>,
  load: (query: Record<string, string>) => Promise<TData>,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const { schoolId, enabled: hasSchool } = useReportSchool();
  return useQuery({
    queryKey: schoolReportKeys.report(schoolId, kind, query),
    queryFn: () => load(query),
    enabled: hasSchool && enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId && previousQuery.queryKey[2] === kind
        ? previous
        : undefined,
  });
}

/**
 * A teacher or parent report of the active school, read WHOLE. The API gives a
 * School Manager these reports for EVERY school they manage, with no `schoolId`
 * parameter; each item names its school, so the items of other schools are
 * set aside here. That is only exact on the complete report, hence every page.
 */
export interface SchoolScoped<TReport> {
  report: TReport;
  /** Items of other schools the manager runs that were set aside (0: the report is the school's alone). */
  outside: number;
}

export function useWholeTeacherReport(query: Record<string, string>, enabled: boolean) {
  const { schoolId, enabled: hasSchool } = useReportSchool();
  return useQuery({
    queryKey: schoolReportKeys.whole(schoolId, 'teacher', query),
    queryFn: async (): Promise<SchoolScoped<TeacherReport>> => {
      const pages = await loadEveryPage(reportsApi.teacher, query);
      const [first] = pages;
      if (!first) throw new Error('Empty report');
      const stints = pages.flatMap((page) => page.groups);
      const groups = stints.filter((stint) => stint.schoolId === schoolId);
      const schools = first.teacher.schools.filter((school) => school.id === schoolId);
      return {
        report: { ...first, teacher: { ...first.teacher, schools }, groups },
        outside: stints.length - groups.length + (first.teacher.schools.length - schools.length),
      };
    },
    enabled: hasSchool && enabled,
    staleTime: STALE_TIME.short,
  });
}

export function useWholeParentReport(query: Record<string, string>, enabled: boolean) {
  const { schoolId, enabled: hasSchool } = useReportSchool();
  return useQuery({
    queryKey: schoolReportKeys.whole(schoolId, 'parent', query),
    queryFn: async (): Promise<SchoolScoped<ParentReport>> => {
      const pages = await loadEveryPage(reportsApi.parent, query);
      const [first] = pages;
      if (!first) throw new Error('Empty report');
      const reports = pages.flatMap((page) => page.childReports);
      const childReports = reports.filter((child) => child.student.schoolId === schoolId);
      const kept = new Set(childReports.map((child) => child.student.id));
      const children = first.parent.children.filter((child) => kept.has(child.id));
      return {
        report: { ...first, parent: { ...first.parent, children }, childReports },
        outside:
          reports.length - childReports.length + (first.parent.children.length - children.length),
      };
    },
    enabled: hasSchool && enabled,
    staleTime: STALE_TIME.short,
  });
}

/** Every student of the active school (any status), to choose whose report to open. */
export function useReportStudents() {
  const { schoolId, enabled } = useReportSchool();
  return useQuery({
    queryKey: schoolReportKeys.students(schoolId),
    queryFn: () => schoolReportsApi.students(schoolId),
    enabled,
    staleTime: STALE_TIME.short,
  });
}
