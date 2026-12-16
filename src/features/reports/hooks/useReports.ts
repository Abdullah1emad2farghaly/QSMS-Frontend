import { useMutation, useQuery } from '@tanstack/react-query';

import { useActiveOrganizationId } from '@/features/organizations';
import { fetchAllPages } from '@/lib/api';
import { STALE_TIME } from '@/lib/query';

import { reportsApi } from '../api/reports.api';
import { reportKeys } from '../constants/query-keys';
import {
  reportPath,
  type ExportFormat,
  type FileReportKind,
  type ReportKind,
} from '../types/report-kinds';

function useScope() {
  const organizationId = useActiveOrganizationId();
  return { organizationId: organizationId ?? 'none', enabled: organizationId !== null };
}

/**
 * One report for the ACTIVE organization. The key holds the organization and
 * the exact query, so another filter or page is another entry; while it loads
 * the previous answer of the SAME report and organization stays visible.
 */
export function useReport<TData>(
  kind: ReportKind,
  query: Record<string, string>,
  load: (query: Record<string, string>) => Promise<TData>,
  { enabled = true }: { enabled?: boolean } = {},
) {
  const scope = useScope();
  return useQuery({
    queryKey: reportKeys.report(scope.organizationId, kind, query),
    queryFn: () => load(query),
    enabled: scope.enabled && enabled,
    staleTime: STALE_TIME.short,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === scope.organizationId && previousQuery.queryKey[2] === kind
        ? previous
        : undefined,
  });
}

export function useReportGroups(schoolId: string | null, search: string) {
  const scope = useScope();
  return useQuery({
    queryKey: reportKeys.groups(scope.organizationId, schoolId ?? 'none', search),
    queryFn: () => reportsApi.groups(schoolId ?? '', search),
    enabled: scope.enabled && schoolId !== null,
    staleTime: STALE_TIME.short,
  });
}

export function useReportStudents(schoolId: string | null, search: string) {
  const scope = useScope();
  return useQuery({
    queryKey: reportKeys.students(scope.organizationId, schoolId ?? 'none', search),
    queryFn: () => reportsApi.students(schoolId ?? '', search),
    enabled: scope.enabled && schoolId !== null,
    staleTime: STALE_TIME.short,
  });
}

/** Every teacher of the ACTIVE organization (the endpoint has no search, so the picker searches the full list). */
export function useOrganizationTeachers() {
  const scope = useScope();
  return useQuery({
    queryKey: reportKeys.teachers(scope.organizationId),
    queryFn: () => fetchAllPages((page) => reportsApi.teachers(scope.organizationId, page)),
    enabled: scope.enabled,
    staleTime: STALE_TIME.short,
  });
}

/** Downloads the complete report file; one at a time per report (the button waits). */
export function useReportExport(kind: FileReportKind) {
  return useMutation({
    mutationFn: async ({
      format,
      query,
    }: {
      format: ExportFormat;
      query: Record<string, string>;
    }) => {
      const file = await reportsApi.export(kind, format, query);
      saveFile(file.blob, file.fileName ?? defaultFileName(kind, format, query));
    },
  });
}

function defaultFileName(
  kind: FileReportKind,
  format: ExportFormat,
  query: Record<string, string>,
) {
  const period =
    query.period === 'CUSTOM' && query.startDate && query.endDate
      ? `${query.startDate}_${query.endDate}`
      : (query.period ?? '').toLowerCase();
  const name = reportPath(kind).replace('/', '-');
  return period ? `qsms-${name}-report-${period}.${format}` : `qsms-${name}-report.${format}`;
}

function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before releasing the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
