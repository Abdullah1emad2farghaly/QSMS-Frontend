import { fileNameFrom, readBlobError } from '@/features/reports';
import { api } from '@/lib/api';
import { httpClient } from '@/lib/axios';

import type { ImportPreview, TemplateLanguage } from '../types/excel-import.types';

const previewPath = (id: string) => `/excel-imports/previews/${encodeURIComponent(id)}`;

/**
 * `excel-import.*` (SCHOOL_MANAGER only). The school is never read from the
 * file: `schoolId` names the ACTIVE school on upload (needed by a manager of
 * several schools, verified by the API). Previews belong to their uploader.
 */
export const excelImportApi = {
  /** `GET /excel-imports/template`: the .xlsx template in Arabic or English. */
  template: async (language: TemplateLanguage) => {
    try {
      const response = await httpClient.get<Blob>('/excel-imports/template', {
        params: { language },
        responseType: 'blob',
      });
      return {
        blob: response.data,
        fileName: fileNameFrom(response.headers['content-disposition']),
      };
    } catch (error) {
      // A refused download answers the usual JSON error inside a Blob.
      throw await readBlobError(error);
    }
  },

  /** `POST /excel-imports/previews`: one .xlsx (multipart `file`) → the PENDING preview. Nothing is written. */
  upload: (schoolId: string, file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<ImportPreview, FormData>('/excel-imports/previews', form, {
      params: { schoolId },
    });
  },

  /** `GET /excel-imports/previews/{id}`: status, summary, every finding and one page of rows. */
  get: (id: string, page: number, pageSize: number) =>
    api.get<ImportPreview>(previewPath(id), {
      params: { page: String(page), pageSize: String(pageSize) },
    }),

  /** `POST …/confirm`: imports everything in one transaction, or nothing. */
  confirm: (id: string) => api.post<ImportPreview>(`${previewPath(id)}/confirm`),

  /** `POST …/cancel`: discards a PENDING preview (its data and file are removed). */
  cancel: (id: string) => api.post<ImportPreview>(`${previewPath(id)}/cancel`),
};
