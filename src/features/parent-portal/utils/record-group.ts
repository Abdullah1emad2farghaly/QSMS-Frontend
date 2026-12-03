import type { StudentWithGroup } from '@/features/students';

/**
 * Which group a record of the child belongs to, as far as a Parent may know:
 * the current group (by name) or, since a student is in ONE group at a time,
 * an earlier one. A Parent may read only the group that holds the child now.
 */
export function recordGroup(
  groupId: string,
  child: StudentWithGroup,
): { kind: 'current'; name: string | null } | { kind: 'earlier' } {
  return groupId === child.groupId
    ? { kind: 'current', name: child.groupName }
    : { kind: 'earlier' };
}
