/*
 * Excel import (Swagger 0.77.2, "Excel Import"): a workbook becomes a PREVIEW
 * on the server (nothing is written), which is then confirmed (all or
 * nothing) or cancelled. Shapes follow `ExcelImportPreview` and its parts.
 */

export type ImportStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
export type IssueSeverity = 'ERROR' | 'CONFLICT' | 'WARNING';
export const ISSUE_SEVERITIES: readonly IssueSeverity[] = ['ERROR', 'CONFLICT', 'WARNING'];
export type RowStatus = 'OK' | 'WARNING' | 'ERROR' | 'CONFLICT';
export type TemplateLanguage = 'ar' | 'en';

/** The column keys the API names in its findings (0.88.2: no parent name; the four-part student name carries it). */
export type ImportColumn =
  | 'studentName'
  | 'studentNationalId'
  | 'studentGender'
  | 'parentPhone'
  | 'parentAddress'
  | 'groupName'
  | 'teacherName'
  | 'teacherPhone'
  | 'learningMode'
  | 'progression'
  | 'startingSurah'
  | 'groupSchedule';

export interface ImportIssue {
  /** The sheet row; null for a finding about the file itself. */
  rowNumber: number | null;
  /** A column key; the API may add others, shown as given. */
  column: string | null;
  severity: IssueSeverity;
  /** Stable, language-independent; other modules' codes kept as they are. */
  code: string;
  params: Record<string, unknown>;
  message: { ar: string; en: string };
}

/** NEW (will be created), EXISTING (reused), or null when an error stopped the check. */
export type Decision = 'NEW' | 'EXISTING' | null;

export interface ImportRow {
  rowNumber: number;
  status: RowStatus;
  student: {
    name: string;
    nationalId: string;
    /** 0.80.0: read from the sheet (null when empty or not accepted); applied only to a NEW student. */
    gender: 'MALE' | 'FEMALE' | null;
    decision: Decision;
  };
  parent: { name: string; phone: string; address: string; decision: Decision };
  teacher: { name: string; phone: string; decision: Decision };
  group: {
    name: string;
    decision: Decision;
    learningMode: string | null;
    progression: string | null;
    startingSurah: number | null;
    schedule: {
      slots: { day: string; startTime: string; endTime: string }[];
      display: { ar: string; en: string };
    };
  };
  issues: ImportIssue[];
}

export interface ImportSummary {
  totalRows: number;
  rowsOk: number;
  rowsWithWarnings: number;
  rowsWithErrors: number;
  rowsWithConflicts: number;
  newUsers: number;
  existingUsers: number;
  newStudents: number;
  existingStudents: number;
  newParents: number;
  existingParents: number;
  newTeachers: number;
  existingTeachers: number;
  newGroups: number;
  existingGroups: number;
  errors: number;
  conflicts: number;
  warnings: number;
}

/** What the confirmed import actually wrote (`ExcelImportResult`). */
export interface ImportResult {
  studentsCreated: number;
  studentsReused: number;
  parentsCreated: number;
  parentsReused: number;
  teachersCreated: number;
  teachersReused: number;
  groupsCreated: number;
  groupsReused: number;
  slotsCreated: number;
  assignmentsCreated: number;
}

export interface ImportPreview {
  id: string;
  schoolId: string;
  status: ImportStatus;
  language: TemplateLanguage;
  fileName: string;
  /** True only while PENDING, not expired, and with no error and no conflict. */
  canConfirm: boolean;
  /** Errors + conflicts. */
  blocking: number;
  createdAt: string;
  /** 24 hours after creation. */
  expiresAt: string;
  summary: ImportSummary;
  /** Every finding; empty once confirmed or cancelled (personal data removed). */
  issues: ImportIssue[];
  rows: { items: ImportRow[]; page: number; pageSize: number; total: number };
  /** The counts written, once CONFIRMED; null before. */
  result: ImportResult | null;
}

/** The documented limits of one upload. */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_DATA_ROWS = 10_000;
/** Rows per page of the preview (the API allows 1–500). */
export const PREVIEW_ROWS_PAGE_SIZE = 50;
