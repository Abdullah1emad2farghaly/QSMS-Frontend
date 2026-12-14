/**
 * Every key starts with the ACTIVE organization id (switching also clears the
 * cache) and carries the interface language: the API writes an entry's
 * readable fields in the request's `Accept-Language` (0.84.0), so a page read
 * in one language is never shown in the other.
 */
export const activityKeys = {
  list: (organizationId: string, language: string, query: Record<string, string>) =>
    ['activity-log', organizationId, 'list', language, query] as const,
  record: (organizationId: string, language: string, id: string) =>
    ['activity-log', organizationId, 'record', language, id] as const,
};
