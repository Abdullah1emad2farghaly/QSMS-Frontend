import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useActiveSchoolId } from '@/features/schools';
import { hasErrorCode } from '@/lib/axios';
import { STALE_TIME } from '@/lib/query';

import { excelImportApi } from '../api/excel-import.api';
import { excelImportKeys } from '../constants/query-keys';
import {
  PREVIEW_ROWS_PAGE_SIZE,
  type ImportPreview,
  type TemplateLanguage,
} from '../types/excel-import.types';
import { saveBlob } from '../utils/workbook';

export function useImportScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}

/**
 * One page of rows of a preview (with its status, summary and findings). The
 * previous page stays visible while the next loads, never another preview.
 */
export function useImportPreview(previewId: string, page: number) {
  const { schoolId, enabled } = useImportScope();
  return useQuery({
    queryKey: excelImportKeys.previewPage(schoolId, previewId, page),
    queryFn: () => excelImportApi.get(previewId, page, PREVIEW_ROWS_PAGE_SIZE),
    enabled: enabled && previewId !== '',
    staleTime: STALE_TIME.short,
    // An expired or unknown preview does not become valid by asking again.
    retry: (count, error) =>
      !hasErrorCode(error, 'EXCEL_IMPORT_PREVIEW_EXPIRED', 'EXCEL_IMPORT_PREVIEW_NOT_FOUND') &&
      count < 2,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === schoolId && previousQuery.queryKey[3] === previewId
        ? previous
        : undefined,
  });
}

/** `GET /excel-imports/template` then the browser download. */
export function useDownloadTemplate() {
  return useMutation({
    mutationFn: async (language: TemplateLanguage) => {
      const file = await excelImportApi.template(language);
      saveBlob(file.blob, file.fileName ?? `qsms-import-template-${language}.xlsx`);
    },
  });
}

/**
 * Uploads the workbook into the ACTIVE school. The answer is the server's
 * preview (page 1 of 100 rows); it is not cached as a page of
 * `PREVIEW_ROWS_PAGE_SIZE`: the preview page reads its own.
 */
export function useUploadWorkbook() {
  const { schoolId } = useImportScope();
  return useMutation({
    mutationFn: (file: File) => excelImportApi.upload(schoolId, file),
  });
}

/** Features whose records a confirmed import writes (read again from the API). */
const WRITTEN = ['students', 'parents', 'teachers', 'groups', 'active-school', 'school-reports'];

/** Codes after which the preview on screen is outdated: it is read again. */
const STALE_CODES = [
  'EXCEL_IMPORT_PREVIEW_NOT_PENDING',
  'EXCEL_IMPORT_PREVIEW_STALE',
  'EXCEL_IMPORT_COMMIT_FAILED',
  'EXCEL_IMPORT_PREVIEW_EXPIRED',
  'EXCEL_IMPORT_CONFIRMATION_BLOCKED',
] as const;

function usePreviewMutation(
  action: (previewId: string) => Promise<ImportPreview>,
  { wrote }: { wrote: boolean },
) {
  const queryClient = useQueryClient();
  const { schoolId } = useImportScope();
  const refreshPreview = (previewId: string) =>
    void queryClient.invalidateQueries({ queryKey: excelImportKeys.preview(schoolId, previewId) });
  return useMutation({
    mutationFn: action,
    onSuccess: (_preview, previewId) => {
      refreshPreview(previewId);
      if (wrote) {
        for (const feature of WRITTEN) {
          void queryClient.invalidateQueries({ queryKey: [feature, schoolId] });
        }
      }
    },
    onError: (error, previewId) => {
      if (hasErrorCode(error, ...STALE_CODES)) refreshPreview(previewId);
    },
  });
}

/** `POST …/confirm`: nothing is shown as imported until the API says CONFIRMED. */
export function useConfirmImport() {
  return usePreviewMutation(excelImportApi.confirm, { wrote: true });
}

export function useCancelImport() {
  return usePreviewMutation(excelImportApi.cancel, { wrote: false });
}
