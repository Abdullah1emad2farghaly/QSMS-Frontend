/** Every key starts with the ACTIVE organization id (switching also clears the cache). */
export const reportKeys = {
  all: (organizationId: string) => ['reports', organizationId] as const,
  report: (organizationId: string, kind: string, query: Record<string, string>) =>
    ['reports', organizationId, kind, query] as const,
  groups: (organizationId: string, schoolId: string, search: string) =>
    ['reports', organizationId, 'selector', 'groups', schoolId, search] as const,
  students: (organizationId: string, schoolId: string, search: string) =>
    ['reports', organizationId, 'selector', 'students', schoolId, search] as const,
  teachers: (organizationId: string) =>
    ['reports', organizationId, 'selector', 'teachers'] as const,
};
