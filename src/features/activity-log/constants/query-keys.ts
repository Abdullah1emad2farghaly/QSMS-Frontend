/** Every key starts with the ACTIVE organization id (switching also clears the cache). */
export const activityKeys = {
  list: (organizationId: string, query: Record<string, string>) =>
    ['activity-log', organizationId, 'list', query] as const,
  record: (organizationId: string, id: string) =>
    ['activity-log', organizationId, 'record', id] as const,
};
