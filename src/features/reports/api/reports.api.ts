import { api, type ApiSuccess, type PaginationMeta } from '@/lib/api';
import { http, httpClient, HttpError, isHttpError } from '@/lib/axios';

import type {
  AttendanceReport,
  EvaluationReport,
  FulfilmentReport,
  GroupReport,
  OrganizationTeacher,
  ParentListReport,
  ParentReport,
  PaymentReport,
  SelectorGroup,
  SelectorStudent,
  StudentReport,
  StudentSessionsReport,
  TeacherReport,
} from '../types/report.types';
import { reportPath, type ExportFormat, type FileReportKind } from '../types/report-kinds';

/** A paginated report: the report object plus the list's `meta`. */
export interface PagedReport<TReport> {
  report: TReport;
  meta: PaginationMeta;
}

const getPaged = <TReport>(url: string, params: Record<string, string>) =>
  http.get<ApiSuccess<TReport, PaginationMeta>>(url, { params }).then((body) => ({
    report: body.data,
    // The contract always sends `meta` here; without it the report is a single page.
    meta: body.meta ?? { page: 1, pageSize: 0, total: 0, totalPages: 1 },
  }));

/**
 * Reports (Swagger 0.74.0). For an Organization Manager every report covers
 * ONLY the session's ACTIVE organization (the API's scope, never the union of
 * the organizations the account manages); `schoolId` and `administrativeUnitId`
 * only narrow it. Ids outside the scope answer 403 `REPORT_SCOPE_FORBIDDEN`.
 */
export const reportsApi = {
  payment: (params: Record<string, string>) =>
    api.get<PaymentReport>('/reports/payment', { params }),
  attendance: (params: Record<string, string>) =>
    api.get<AttendanceReport>('/reports/attendance', { params }),
  memorization: (params: Record<string, string>) =>
    getPaged<FulfilmentReport>('/reports/memorization', params),
  revision: (params: Record<string, string>) =>
    getPaged<FulfilmentReport>('/reports/revision', params),
  evaluation: (params: Record<string, string>) =>
    getPaged<EvaluationReport>('/reports/evaluation', params),
  student: (params: Record<string, string>) => getPaged<StudentReport>('/reports/student', params),
  /** 0.91.0: ONE student, one row per session; pages of sessions. */
  studentSessions: (params: Record<string, string>) =>
    getPaged<StudentSessionsReport>('/reports/student/sessions', params),
  group: (params: Record<string, string>) => getPaged<GroupReport>('/reports/group', params),
  teacher: (params: Record<string, string>) => getPaged<TeacherReport>('/reports/teacher', params),
  /** 0.74.0: every Parent linked to the active organization, one row each; pages of Parents. */
  parents: (params: Record<string, string>) =>
    getPaged<ParentListReport>('/reports/parents', params),
  /** One Parent (`parentId` required for this role); pages of their children. */
  parent: (params: Record<string, string>) => getPaged<ParentReport>('/reports/parent', params),

  /**
   * `GET /reports/{kind}/csv|xlsx` (`/reports/student/sessions/…` for the
   * per-session report): the SAME report (same scope, period and
   * filters) as one complete file, headers in the request language.
   */
  export: async (kind: FileReportKind, format: ExportFormat, params: Record<string, string>) => {
    // A file has no pages: the complete report is exported.
    const { page: _page, pageSize: _pageSize, ...query } = params;
    try {
      const response = await httpClient.get<Blob>(`/reports/${reportPath(kind)}/${format}`, {
        params: query,
        responseType: 'blob',
      });
      return {
        blob: response.data,
        fileName: fileNameFrom(response.headers['content-disposition']),
      };
    } catch (error) {
      throw await readBlobError(error);
    }
  },

  /** `GET /reports/schools/{schoolId}/groups`: groups of one school of the ACTIVE organization. */
  groups: (schoolId: string, search: string) =>
    api.getPage<SelectorGroup>(`/reports/schools/${encodeURIComponent(schoolId)}/groups`, {
      params: { pageSize: '50', sort: 'name', ...(search ? { search: search.slice(0, 100) } : {}) },
    }),

  /** `GET /reports/schools/{schoolId}/students`: students (every status) of one school of the ACTIVE organization. */
  students: (schoolId: string, search: string) =>
    api.getPage<SelectorStudent>(`/reports/schools/${encodeURIComponent(schoolId)}/students`, {
      params: {
        pageSize: '50',
        sort: 'fullName',
        ...(search ? { search: search.slice(0, 100) } : {}),
      },
    }),

  /** `GET /teachers/organizations/{organizationId}`: one page of the ACTIVE organization's teachers. */
  teachers: (organizationId: string, page: number) =>
    api.getPage<OrganizationTeacher>(
      `/teachers/organizations/${encodeURIComponent(organizationId)}`,
      {
        params: { page: String(page), pageSize: '100' },
      },
    ),
};

/** `attachment; filename="…"` (or RFC 5987 `filename*=UTF-8''…`) → the file name, if any. */
export function fileNameFrom(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    try {
      return decodeURIComponent(encoded[1].trim());
    } catch {
      return null;
    }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header);
  return plain?.[1]?.trim() ?? null;
}

/** A file request that fails answers the usual JSON error inside a Blob: read it so the code is known. */
export async function readBlobError(error: unknown): Promise<unknown> {
  if (!isHttpError(error) || !(error.data instanceof Blob)) return error;
  try {
    const body = JSON.parse(await error.data.text()) as {
      error?: { code?: string; message?: string };
    };
    return new HttpError({
      message: body.error?.message ?? error.message,
      kind: error.kind,
      status: error.status,
      data: body,
      cause: error,
      code: body.error?.code ?? null,
      serverMessage: body.error?.message ?? null,
      requestId: error.requestId,
    });
  } catch {
    return error;
  }
}
