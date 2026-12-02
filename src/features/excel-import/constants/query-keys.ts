/** Every key starts with the ACTIVE school id (switching also clears the cache). */
export const excelImportKeys = {
  all: (schoolId: string) => ['excel-import', schoolId] as const,
  preview: (schoolId: string, previewId: string) =>
    ['excel-import', schoolId, 'preview', previewId] as const,
  previewPage: (schoolId: string, previewId: string, page: number) =>
    ['excel-import', schoolId, 'preview', previewId, page] as const,
};
