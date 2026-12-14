/**
 * Every key starts with the ACTIVE school id (switching also clears the cache)
 * and carries the interface language, in which the API writes an entry's
 * readable fields (0.84.0).
 */
export const schoolActivityKeys = {
  list: (schoolId: string, language: string, query: Record<string, string>) =>
    ['school-activity', schoolId, 'list', language, query] as const,
  record: (schoolId: string, language: string, id: string) =>
    ['school-activity', schoolId, 'record', language, id] as const,
};
