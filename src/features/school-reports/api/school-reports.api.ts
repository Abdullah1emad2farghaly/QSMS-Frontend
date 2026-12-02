import type { PagedReport } from '@/features/reports';
import { api, fetchAllPages, MAX_PAGE_SIZE } from '@/lib/api';

/** A student of the active school, any status (to choose whose report to open). */
export interface ReportStudentChoice {
  id: string;
  fullName: string;
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
  groupName?: string | null;
}

export const schoolReportsApi = {
  /**
   * `GET /students/schools/{schoolId}`: every student of the active school,
   * every status (an archived student keeps their report), all pages, by name.
   */
  students: (schoolId: string) =>
    fetchAllPages((page) =>
      api.getPage<ReportStudentChoice>(`/students/schools/${encodeURIComponent(schoolId)}`, {
        params: { page: String(page), pageSize: String(MAX_PAGE_SIZE), sort: 'fullName' },
      }),
    ),
};

/** At most this many pages (of 100 items) are read to show a report whole. */
export const MAX_WHOLE_PAGES = 50;

/** The report is too large to read whole here: it is not shown at all rather than in part. */
export class ReportTooLargeError extends Error {
  constructor() {
    super('The report is too large to be shown whole.');
    this.name = 'ReportTooLargeError';
  }
}

/**
 * Every page of a paged report, in order (largest documented page size).
 * Used where the report must be read whole before it can be shown exactly
 * (see the teacher and parent reports).
 */
export async function loadEveryPage<TReport>(
  load: (query: Record<string, string>) => Promise<PagedReport<TReport>>,
  query: Record<string, string>,
): Promise<TReport[]> {
  const pages: TReport[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const answer = await load({ ...query, page: String(page), pageSize: String(MAX_PAGE_SIZE) });
    pages.push(answer.report);
    totalPages = Math.max(1, answer.meta.totalPages);
    // Never show part of a report as if it were all of it.
    if (totalPages > MAX_WHOLE_PAGES) throw new ReportTooLargeError();
    page += 1;
  } while (page <= totalPages);
  return pages;
}
