import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui';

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

/** The action's name; an action this build does not know is shown exactly as recorded. */
export function ActionBadge({ action }: { action: string }) {
  const { t } = useTranslation('activity');
  if (!isKnownAction(action)) return <Badge>{action}</Badge>;
  return <Badge tone={TONE[action] ?? 'neutral'}>{t(`actions.${action}`)}</Badge>;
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

/** The record type in the UI language, from the API's `{ ar, en }` labels; the stored machine value only when the API has no label. */
export function EntityTypeLabel({
  record,
}: {
  record: Pick<AuditRecord, 'entityType' | 'entityTypeName'>;
}) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage ?? i18n.language;
  if (record.entityTypeName)
    return <>{language.startsWith('ar') ? record.entityTypeName.ar : record.entityTypeName.en}</>;
  return (
    <bdi dir="ltr" className="font-mono text-xs">
      {record.entityType}
    </bdi>
  );
}
