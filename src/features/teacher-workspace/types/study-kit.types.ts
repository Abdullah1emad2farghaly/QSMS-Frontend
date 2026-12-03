/**
 * What the Teacher's session page needs from one kind of study (memorization
 * or revision) to show and write its records and next-session assignments.
 * The two share their shapes (`SessionStudy`); only the range a Teacher enters,
 * the endpoints and the wording differ. Each kind implements this once
 * (`components/study-kits.ts`) and the sheet and panel are written once.
 */
import type { ComponentType } from 'react';

import type { QuranRange, RangeDirection, SessionStudy } from '@/features/academics';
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

/** The part of a TanStack query the section uses. */
export interface StudyQuery {
  data: SessionStudy | undefined;
  error: Error | null;
  isError: boolean;
  isFetching: boolean;
  refetch: () => Promise<unknown>;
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

export interface StudyKit<TRange> {
  kind: TeacherStudyKind;
  /** The API's limit of records per request. */
  maxRecords: number;
  useStudy: (
    groupId: string,
    sessionId: string,
    options: { enabled: boolean; live: boolean },
  ) => StudyQuery;
  useRecord: (
    groupId: string,
    sessionId: string,
  ) => StudyAction<
    { gps: Gps; records: { studentId: string; range: TRange }[] },
    { results: readonly unknown[] }
  >;
  useCorrect: (
    groupId: string,
    sessionId: string,
  ) => StudyAction<
    { recordId: string; body: { gps: Gps; range: TRange; reason?: string } },
    { outcome: 'CORRECTED' | 'UNCHANGED' }
  >;
  useDefine: (
    groupId: string,
    sessionId: string,
  ) => StudyAction<{ studentId?: string; range: TRange }>;
  useChange: (
    groupId: string,
    sessionId: string,
  ) => StudyAction<{ assignmentId: string; range: TRange }>;
  useCancel: (groupId: string, sessionId: string) => StudyAction<string>;
  /** The request an API range was entered as, to resend it "as assigned"; null if it cannot be. */
  requestOf: (range: QuranRange) => TRange | null;
  RangeForm: ComponentType<StudyRangeFormProps<TRange>>;
}
