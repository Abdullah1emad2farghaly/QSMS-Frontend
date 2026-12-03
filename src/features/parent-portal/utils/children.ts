import { STUDENT_STATUSES, type StudentWithGroup } from '@/features/students';

/**
 * The children in the order the dashboard lists them: ACTIVE first, then
 * INACTIVE, then ARCHIVED (`STUDENT_STATUSES` order); within a status, the
 * API's order (by name) is kept.
 */
export function orderChildren(children: readonly StudentWithGroup[]): StudentWithGroup[] {
  return children
    .map((child, index) => ({ child, index }))
    .sort(
      (a, b) =>
        STUDENT_STATUSES.indexOf(a.child.status) - STUDENT_STATUSES.indexOf(b.child.status) ||
        a.index - b.index,
    )
    .map(({ child }) => child);
}
