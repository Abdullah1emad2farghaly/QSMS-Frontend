import { useActiveSchoolId } from '@/features/schools';

/**
 * The active school id (the session's ACTIVE entity, never the URL), or a
 * placeholder that keeps every query disabled while there is none.
 */
export function useTeacherScope() {
  const schoolId = useActiveSchoolId();
  return { schoolId: schoolId ?? 'none', enabled: schoolId !== null };
}
