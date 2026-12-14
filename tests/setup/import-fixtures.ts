import type { AuditRecord } from '@/features/activity-log';
import type {
  ImportIssue,
  ImportPreview,
  ImportRow,
  ImportSummary,
} from '@/features/excel-import/types/excel-import.types';

import { readableAudit } from './audit-fixtures';

/* Excel-import previews and audit records shaped like the Swagger 0.77.2 schemas. Test data only. */

export function importRow(overrides: Partial<ImportRow> = {}): ImportRow {
  return {
    rowNumber: 2,
    status: 'OK',
    student: {
      name: 'Omar Ahmed Mohamed',
      nationalId: '30001010123456',
      gender: 'MALE',
      decision: 'NEW',
    },
    parent: {
      name: 'Ahmed Mohamed Ali',
      phone: '+201012345678',
      address: 'Barmasha',
      decision: 'EXISTING',
    },
    teacher: { name: 'Khaled Ahmed Hassan', phone: '+201098765432', decision: 'NEW' },
    group: {
      name: 'Al Fajr Circle',
      decision: 'NEW',
      learningMode: 'GROUP',
      progression: 'FORWARD',
      startingSurah: 78,
      schedule: {
        slots: [{ day: 'SATURDAY', startTime: '16:00', endTime: '17:00' }],
        display: { ar: 'السبت 16:00-17:00', en: 'Saturday 16:00-17:00' },
      },
    },
    issues: [],
    ...overrides,
  };
}

export const issue = (overrides: Partial<ImportIssue> = {}): ImportIssue => ({
  rowNumber: 3,
  column: 'studentNationalId',
  severity: 'ERROR',
  code: 'INVALID_STUDENT_NATIONAL_ID',
  params: {},
  message: { ar: 'الرقم القومي غير صالح.', en: 'The National ID is not valid.' },
  ...overrides,
});

const summary = (overrides: Partial<ImportSummary> = {}): ImportSummary => ({
  totalRows: 2,
  rowsOk: 2,
  rowsWithWarnings: 0,
  rowsWithErrors: 0,
  rowsWithConflicts: 0,
  newUsers: 3,
  existingUsers: 1,
  newStudents: 2,
  existingStudents: 0,
  newParents: 1,
  existingParents: 1,
  newTeachers: 1,
  existingTeachers: 0,
  newGroups: 1,
  existingGroups: 0,
  errors: 0,
  conflicts: 0,
  warnings: 0,
  ...overrides,
});

/** A PENDING preview of `school-1` with no blocking finding (ready to confirm). */
export function preview(overrides: Partial<ImportPreview> = {}): ImportPreview {
  return {
    id: 'preview-1',
    schoolId: 'school-1',
    status: 'PENDING',
    language: 'en',
    fileName: 'students.xlsx',
    canConfirm: true,
    blocking: 0,
    createdAt: '2026-12-02T08:00:00.000Z',
    expiresAt: '2026-12-03T08:00:00.000Z',
    summary: summary(),
    issues: [
      issue({
        rowNumber: null,
        column: null,
        severity: 'WARNING',
        code: 'EXCEL_IMPORT_EXTRA_COLUMNS',
        message: { ar: 'عمود زائد تم تجاهله.', en: 'An extra column was ignored.' },
      }),
    ],
    rows: {
      items: [
        importRow(),
        importRow({
          rowNumber: 3,
          student: {
            name: 'Hoda Samia Hassan',
            nationalId: '30002020123456',
            gender: 'FEMALE',
            decision: 'NEW',
          },
        }),
      ],
      page: 1,
      pageSize: 50,
      total: 2,
    },
    result: null,
    ...overrides,
  };
}

/** A PENDING preview that cannot be confirmed: one error and one conflict. */
export function blockedPreview(): ImportPreview {
  return preview({
    canConfirm: false,
    blocking: 2,
    summary: summary({
      rowsOk: 0,
      rowsWithErrors: 1,
      rowsWithConflicts: 1,
      errors: 1,
      conflicts: 1,
    }),
    issues: [
      issue(),
      issue({
        rowNumber: 2,
        column: 'parentPhone',
        severity: 'CONFLICT',
        code: 'EXCEL_IMPORT_PHONE_CONFLICT',
        message: {
          ar: 'الهاتف مسجل لحساب باسم آخر.',
          en: 'The phone belongs to an account with another name.',
        },
      }),
    ],
    rows: {
      items: [
        importRow({ status: 'CONFLICT', issues: [] }),
        importRow({
          rowNumber: 3,
          status: 'ERROR',
          student: { name: 'Hoda Samia Hassan', nationalId: '123', gender: null, decision: null },
        }),
      ],
      page: 1,
      pageSize: 50,
      total: 2,
    },
  });
}

/** The same preview once the API confirmed it: rows and findings removed, `result` set. */
export function confirmedPreview(): ImportPreview {
  return preview({
    status: 'CONFIRMED',
    canConfirm: false,
    issues: [],
    rows: { items: [], page: 1, pageSize: 50, total: 0 },
    result: {
      studentsCreated: 2,
      studentsReused: 0,
      parentsCreated: 1,
      parentsReused: 1,
      teachersCreated: 1,
      teachersReused: 0,
      groupsCreated: 1,
      groupsReused: 0,
      slotsCreated: 1,
      assignmentsCreated: 2,
    },
  });
}

/** An audit record with its readable fields (0.84.0) in English, as for an `en` request. */
export function auditRecord(overrides: Partial<AuditRecord> = {}): AuditRecord {
  return readableAudit({
    id: 'audit-1',
    actorUserId: 'manager-user',
    actorName: 'Ahmed Ali Hassan',
    action: 'CREATE',
    module: 'students',
    entityType: 'Student',
    entityTypeName: { ar: 'طالب', en: 'Student' },
    entityId: 'student-1',
    entityName: 'Omar Ahmed Mohamed',
    before: null,
    after: { fullName: 'Omar Ahmed Mohamed' },
    ipAddress: '10.0.0.7',
    userAgent: 'Mozilla/5.0',
    organizationId: 'org-1',
    organizationName: 'Al Furqan Foundation',
    schoolId: 'school-1',
    schoolName: 'Al Noor School',
    timestamp: '2026-12-02T08:30:00.000Z',
    ...overrides,
  });
}
