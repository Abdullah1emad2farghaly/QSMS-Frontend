import { SCHOOL_AREA_ROUTES } from '@/features/schools';

export const IMPORT_ROUTES = {
  UPLOAD: SCHOOL_AREA_ROUTES.IMPORT,
  /** One preview (kept 24 hours by the API; the address is the only way back to it). */
  preview: (previewId: string) => `${SCHOOL_AREA_ROUTES.IMPORT}/${encodeURIComponent(previewId)}`,
} as const;
