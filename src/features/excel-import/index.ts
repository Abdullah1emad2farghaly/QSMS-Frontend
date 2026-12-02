/**
 * Public API of the "excel-import" feature (School Manager: import students,
 * parents, teachers, groups and schedules from one workbook into the ACTIVE
 * school, through a server preview that is confirmed or cancelled). Routes
 * are exposed separately through `./routes`.
 */
export { excelImportKeys } from './constants/query-keys';
export { IMPORT_ROUTES } from './constants/routes';
export type { ImportPreview } from './types/excel-import.types';
