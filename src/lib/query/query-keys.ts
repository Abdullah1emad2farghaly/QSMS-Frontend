export type QueryKeyParams = Readonly<Record<string, unknown>>;

/**
 * Builds a hierarchical query-key factory for one feature/resource scope.
 * Hierarchy enables precise invalidation:
 *   invalidateQueries({ queryKey: keys.all })      → everything in the scope
 *   invalidateQueries({ queryKey: keys.lists() })  → every list, any params
 *
 * @example
 *   export const thingKeys = createQueryKeys('things');
 *   useQuery({ queryKey: thingKeys.detail(id), queryFn: () => getThing(id) });
 */
export function createQueryKeys<const TScope extends string>(scope: TScope) {
  const all = [scope] as const;

  return {
    all,
    lists: () => [...all, 'list'] as const,
    list: (params: QueryKeyParams = {}) => [...all, 'list', params] as const,
    details: () => [...all, 'detail'] as const,
    detail: (id: string | number) => [...all, 'detail', id] as const,
  };
}
