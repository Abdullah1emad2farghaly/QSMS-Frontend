/**
 * Every key starts with the ACTIVE school id: another school is another cache
 * entry (and switching school also clears the cache), so a report of one
 * school is never shown for another.
 */
export const schoolReportKeys = {
  all: (schoolId: string) => ['school-reports', schoolId] as const,
  report: (schoolId: string, kind: string, query: Record<string, string>) =>
    ['school-reports', schoolId, kind, query] as const,
  /** The teacher and parent reports read whole (every page), see `useWholeReport`. */
  whole: (schoolId: string, kind: string, query: Record<string, string>) =>
    ['school-reports', schoolId, kind, 'whole', query] as const,
  students: (schoolId: string) => ['school-reports', schoolId, 'selector', 'students'] as const,
};
