import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

import { AUDIT_ACTIONS, type AuditAction, type AuditRecord } from '../types/activity.types';

const isKnownAction = (value: string): value is AuditAction =>
  (AUDIT_ACTIONS as readonly string[]).includes(value);

const TONE: Partial<Record<AuditAction, 'success' | 'warning' | 'primary'>> = {
  CREATE: 'primary',
  APPROVE: 'success',
  ACTIVATE: 'success',
  PAYMENT: 'success',
  REJECT: 'warning',
  DELETE: 'warning',
  DEACTIVATE: 'warning',
};

/**
 * The action as the API names it in the response language (`actionLabel`,
 * 0.84.0); its tone comes from the stable `action`. An action this build does
 * not know keeps a neutral tone.
 */
export function ActionBadge({
  record,
}: {
  record: Pick<AuditRecord, 'action' | 'actionLabel' | 'language'>;
}) {
  const tone = isKnownAction(record.action) ? (TONE[record.action] ?? 'neutral') : 'neutral';
  return (
    <Badge tone={tone}>
      <span lang={record.language}>{record.actionLabel}</span>
    </Badge>
  );
}

/** Who did it: the current name, "System" for a system event, never a guessed name. */
export function ActorName({ record }: { record: Pick<AuditRecord, 'actorName' | 'actorUserId'> }) {
  const { t } = useTranslation('activity');
  if (record.actorName) return <>{record.actorName}</>;
  return (
    <span className="text-muted-foreground">
      {record.actorUserId === null ? t('system') : t('unknownActor')}
    </span>
  );
}

/**
 * The record type: the API's label in the response language (0.84.0), else its
 * `{ ar, en }` label in the interface language (0.74.0), else the stored
 * machine value for a type the API does not know.
 */
export function EntityTypeLabel({
  record,
}: {
  record: Pick<AuditRecord, 'entityType' | 'entityTypeName' | 'entityTypeLabel' | 'language'>;
}) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  if (record.entityTypeLabel) return <span lang={record.language}>{record.entityTypeLabel}</span>;
  if (record.entityTypeName)
    return <>{language.startsWith('ar') ? record.entityTypeName.ar : record.entityTypeName.en}</>;
  return (
    <bdi dir="ltr" className="font-mono text-xs">
      {record.entityType}
    </bdi>
  );
}

/**
 * What happened, in one sentence written by the API (0.84.0): who did what to
 * which record, with names. Marked with the language it was written in.
 */
export function ActivitySentence({
  record,
  className,
}: {
  record: Pick<AuditRecord, 'description' | 'language'>;
  className?: string;
}) {
  return (
    <span lang={record.language} className={cn('text-pretty break-words', className)}>
      {record.description}
    </span>
  );
}
