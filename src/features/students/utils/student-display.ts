import type { StatusTone } from '@/components/ui';

import type { StudentStatus, StudentTransition } from '../types/student.types';

export const STUDENT_STATUS_TONE: Record<StudentStatus, StatusTone> = {
  ACTIVE: 'success',
  INACTIVE: 'warning',
  ARCHIVED: 'neutral',
};

/**
 * The lifecycle operations the API documents for a status:
 * ACTIVE → INACTIVE (deactivate), INACTIVE → ACTIVE (reactivate),
 * ACTIVE or INACTIVE → ARCHIVED (archive, final). An ARCHIVED student is read-only.
 */
export function transitionsFor(status: StudentStatus): StudentTransition[] {
  switch (status) {
    case 'ACTIVE':
      return ['deactivate', 'archive'];
    case 'INACTIVE':
      return ['reactivate', 'archive'];
    case 'ARCHIVED':
      return [];
  }
}

/** Name and join date can be corrected while ACTIVE or INACTIVE (`STUDENT_ARCHIVED` otherwise). */
export const canEditStudent = (status: StudentStatus) => status !== 'ARCHIVED';
