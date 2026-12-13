import { useTranslation } from 'react-i18next';

import { Badge, StatusBadge, type StatusTone } from '@/components/ui';

import type {
  Decision,
  ImportColumn,
  ImportIssue,
  ImportStatus,
  IssueSeverity,
  RowStatus,
} from '../types/excel-import.types';

export const SEVERITY_TONE: Record<IssueSeverity, StatusTone> = {
  ERROR: 'danger',
  CONFLICT: 'warning',
  WARNING: 'info',
};

const ROW_TONE: Record<RowStatus, StatusTone> = {
  OK: 'success',
  WARNING: 'info',
  CONFLICT: 'warning',
  ERROR: 'danger',
};

const STATUS_TONE: Record<ImportStatus, StatusTone> = {
  PENDING: 'info',
  CONFIRMED: 'success',
  CANCELLED: 'neutral',
  EXPIRED: 'warning',
};

export function SeverityBadge({ severity }: { severity: IssueSeverity }) {
  const { t } = useTranslation('excelImport');
  return <StatusBadge tone={SEVERITY_TONE[severity]} label={t(`severity.${severity}`)} />;
}

export function RowStatusBadge({ status }: { status: RowStatus }) {
  const { t } = useTranslation('excelImport');
  return <StatusBadge tone={ROW_TONE[status]} label={t(`rowStatus.${status}`)} />;
}

export function PreviewStatusBadge({ status }: { status: ImportStatus }) {
  const { t } = useTranslation('excelImport');
  return <StatusBadge tone={STATUS_TONE[status]} label={t(`status.${status}`)} />;
}

/** Will be created, reused, or not decided (an error stopped the check). */
export function DecisionBadge({ decision }: { decision: Decision }) {
  const { t } = useTranslation('excelImport');
  if (decision === null) return <Badge>{t('decision.unknown')}</Badge>;
  return (
    <Badge tone={decision === 'NEW' ? 'primary' : 'neutral'}>{t(`decision.${decision}`)}</Badge>
  );
}

const COLUMNS: readonly ImportColumn[] = [
  'studentName',
  'studentNationalId',
  'studentGender',
  'parentName',
  'parentPhone',
  'parentAddress',
  'groupName',
  'teacherName',
  'teacherPhone',
  'learningMode',
  'progression',
  'startingSurah',
  'groupSchedule',
];
const isColumn = (value: string): value is ImportColumn =>
  (COLUMNS as readonly string[]).includes(value);

/** The column of a finding in the UI language; a key this build does not know is shown as given. */
export function ColumnLabel({ column }: { column: string }) {
  const { t } = useTranslation('excelImport');
  return isColumn(column) ? (
    <>{t(`columns.${column}`)}</>
  ) : (
    <bdi dir="ltr" className="font-mono text-xs">
      {column}
    </bdi>
  );
}

/** The API's own message, in the UI language (it sends both). */
export function useIssueMessage() {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  return (issue: Pick<ImportIssue, 'message'>) =>
    language.startsWith('ar') ? issue.message.ar : issue.message.en;
}
