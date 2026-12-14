/**
 * What the Teacher's session page needs from one kind of study (memorization
 * or revision). Both are read and written together (`/recitation/sessions/{id}`,
 * `hooks/useSessionRecitation.ts`); a kit holds what differs: the range a
 * Teacher enters and how it is shown before saving, and the per-item writes
 * each module keeps (correct, change, cancel). Each kind implements this once
 * (`components/study-kits.ts`).
 */
import type { ComponentType } from 'react';

import type { QuranRange, RangeDirection } from '@/features/academics';
import type { Gps } from '@/features/public-creation';

export type TeacherStudyKind = 'memorization' | 'revision';

/** The part of a TanStack mutation the sheet and panel use. */
export interface StudyAction<TVariables, TData = unknown> {
  mutate: (variables: TVariables, options?: { onSuccess?: (data: TData) => void }) => void;
  reset: () => void;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
}

/** The form of one range inside the range dialog; it validates and hands over the request. */
export interface StudyRangeFormProps<TRange> {
  formId: string;
  /** The range the form starts from (a record to correct, an assignment); null = empty. */
  initial: QuranRange | null;
  /** The group's progression: the direction of an empty form. */
  direction: RangeDirection;
  /** An optional correction reason, sent only when not blank. */
  withReason: boolean;
  pending: boolean;
  onSubmit: (range: TRange, reason: string | undefined) => void;
}

/** A staged range, before the API calculates it: what the Teacher entered, in words. */
export interface StudyRangeSummaryProps<TRange> {
  range: TRange;
  language: string;
}

export interface StudyKit<TRange> {
  kind: TeacherStudyKind;
  /** The API's limit of records per part of a request. */
  maxRecords: number;
  useCorrect: (
    groupId: string,
    sessionId: string,
  ) => StudyAction<
    { recordId: string; body: { gps: Gps; range: TRange; reason?: string } },
    { outcome: 'CORRECTED' | 'UNCHANGED' }
  >;
  useChange: (
    groupId: string,
    sessionId: string,
  ) => StudyAction<{ assignmentId: string; range: TRange }>;
  useCancel: (groupId: string, sessionId: string) => StudyAction<string>;
  /** The request an API range was entered as, to resend it "as assigned"; null if it cannot be. */
  requestOf: (range: QuranRange) => TRange | null;
  RangeForm: ComponentType<StudyRangeFormProps<TRange>>;
  RangeSummary: ComponentType<StudyRangeSummaryProps<TRange>>;
}
