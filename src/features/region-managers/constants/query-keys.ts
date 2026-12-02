/** Every key starts with the ACTIVE organization id (switching also clears the cache). */
export const regionManagerKeys = {
  all: (organizationId: string) => ['region-managers', organizationId] as const,
  list: (organizationId: string, page: number) =>
    ['region-managers', organizationId, 'list', page] as const,
  history: (organizationId: string) => ['region-managers', organizationId, 'history'] as const,
};
