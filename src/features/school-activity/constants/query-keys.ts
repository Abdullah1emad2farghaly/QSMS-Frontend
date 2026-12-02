/** Every key starts with the ACTIVE school id (switching also clears the cache). */
export const schoolActivityKeys = {
  list: (schoolId: string, query: Record<string, string>) =>
    ['school-activity', schoolId, 'list', query] as const,
  record: (schoolId: string, id: string) => ['school-activity', schoolId, 'record', id] as const,
};
