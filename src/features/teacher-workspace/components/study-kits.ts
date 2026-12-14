import {
  useCancelAssignment,
  useChangeAssignment,
  useCorrectMemorization,
  useDefineAssignment,
  useRecordMemorization,
  useSessionMemorization,
} from '../hooks/useSessionMemorization';
import {
  useCancelRevisionAssignment,
  useChangeRevisionAssignment,
  useCorrectRevision,
  useDefineRevisionAssignment,
  useRecordRevision,
  useSessionRevision,
} from '../hooks/useSessionRevision';
import type { StudyKit } from '../types/study-kit.types';
import {
  MAX_MEMORIZATION_RECORDS,
  MAX_REVISION_RECORDS,
  type RangeRequest,
  type RevisionRangeRequest,
} from '../types/teacher-workspace.types';
import { requestOf } from '../utils/memorization';
import { revisionRequestOf } from '../utils/revision';
import { MemorizationRangeForm } from './RangeFields';
import { RevisionRangeForm } from './RevisionRangeFields';

/**
 * Memorization: read and written through `/recitation/sessions/{id}` (its
 * memorization part); changed, cancelled and corrected through `/memorization/…`.
 * A range is a start ayah, a unit (lines included), an amount and a direction.
 */
export const MEMORIZATION_KIT: StudyKit<RangeRequest> = {
  kind: 'memorization',
  maxRecords: MAX_MEMORIZATION_RECORDS,
  useStudy: useSessionMemorization,
  useRecord: useRecordMemorization,
  useCorrect: useCorrectMemorization,
  useDefine: useDefineAssignment,
  useChange: useChangeAssignment,
  useCancel: useCancelAssignment,
  requestOf,
  RangeForm: MemorizationRangeForm,
};

/**
 * Revision: read and written through `/recitation/sessions/{id}` (its revision
 * part); changed, cancelled and corrected through `/revision/…`. A range is
 * entered as start + unit + amount, or from one surah to another.
 */
export const REVISION_KIT: StudyKit<RevisionRangeRequest> = {
  kind: 'revision',
  maxRecords: MAX_REVISION_RECORDS,
  useStudy: useSessionRevision,
  useRecord: useRecordRevision,
  useCorrect: useCorrectRevision,
  useDefine: useDefineRevisionAssignment,
  useChange: useChangeRevisionAssignment,
  useCancel: useCancelRevisionAssignment,
  requestOf: revisionRequestOf,
  RangeForm: RevisionRangeForm,
};
