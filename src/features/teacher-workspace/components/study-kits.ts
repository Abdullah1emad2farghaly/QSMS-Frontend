import {
  useCancelAssignment,
  useChangeAssignment,
  useCorrectMemorization,
} from '../hooks/useSessionMemorization';
import {
  useCancelRevisionAssignment,
  useChangeRevisionAssignment,
  useCorrectRevision,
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
import { MemorizationRangeSummary, RevisionRangeSummary } from './RangeSummary';
import { RevisionRangeForm } from './RevisionRangeFields';

/**
 * Memorization: recorded and assigned with revision through
 * `/recitation/sessions/{id}`; corrected, changed and cancelled through
 * `/memorization/…`. A range is a start ayah, a unit (lines included), an
 * amount and a direction.
 */
export const MEMORIZATION_KIT: StudyKit<RangeRequest> = {
  kind: 'memorization',
  maxRecords: MAX_MEMORIZATION_RECORDS,
  useCorrect: useCorrectMemorization,
  useChange: useChangeAssignment,
  useCancel: useCancelAssignment,
  requestOf,
  RangeForm: MemorizationRangeForm,
  RangeSummary: MemorizationRangeSummary,
};

/**
 * Revision: recorded and assigned with memorization through
 * `/recitation/sessions/{id}`; corrected, changed and cancelled through
 * `/revision/…`. A range is entered as start + unit + amount, or from one
 * surah to another.
 */
export const REVISION_KIT: StudyKit<RevisionRangeRequest> = {
  kind: 'revision',
  maxRecords: MAX_REVISION_RECORDS,
  useCorrect: useCorrectRevision,
  useChange: useChangeRevisionAssignment,
  useCancel: useCancelRevisionAssignment,
  requestOf: revisionRequestOf,
  RangeForm: RevisionRangeForm,
  RangeSummary: RevisionRangeSummary,
};
