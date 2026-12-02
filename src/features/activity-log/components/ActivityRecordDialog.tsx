import type { UseQueryResult } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, Skeleton } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { formatDateTime } from '@/lib/utils/format-date';

import { useActivityRecord } from '../hooks/useActivity';
import type { AuditRecord } from '../types/activity.types';
import { ActionBadge, ActorName, EntityTypeLabel } from './ActivityLabels';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm break-words">{children}</dd>
    </div>
  );
}

/** A recorded value exactly as stored (technical identifiers stay left-to-right). */
function Raw({ value }: { value: string }) {
  return (
    <bdi dir="ltr" className="font-mono text-xs">
      {value}
    </bdi>
  );
}

/** A current name from the API, or plainly "not available" (deleted, unreadable, or a type without a name). */
function Named({ value }: { value: string | null }) {
  const { t } = useTranslation('activity');
  return value ? (
    <>{value}</>
  ) : (
    <span className="text-muted-foreground">{t('details.notAvailable')}</span>
  );
}

function Snapshot({ title, value }: { title: string; value: Record<string, unknown> | null }) {
  const { t } = useTranslation('activity');
  return (
    <div className="min-w-0 space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {value === null ? (
        <p className="text-sm text-muted-foreground">{t('details.noSnapshot')}</p>
      ) : (
        <pre
          dir="ltr"
          className="max-h-64 overflow-x-hidden overflow-y-auto rounded-lg bg-muted/60 p-3 text-start font-mono text-xs leading-relaxed whitespace-pre-wrap break-all"
        >
          {JSON.stringify(value, null, 2)}
        </pre>
      )}
    </div>
  );
}

function RecordBody({ record }: { record: AuditRecord }) {
  const { t, i18n } = useTranslation('activity');
  const language = i18n.resolvedLanguage ?? i18n.language;
  return (
    <div className="space-y-5">
      <dl className="divide-y divide-border">
        <Field label={t('columns.when')}>{formatDateTime(record.timestamp, language)}</Field>
        <Field label={t('columns.actor')}>
          <ActorName record={record} />
        </Field>
        <Field label={t('columns.action')}>
          <ActionBadge action={record.action} />
        </Field>
        <Field label={t('details.entityType')}>
          <EntityTypeLabel record={record} />
        </Field>
        <Field label={t('details.entityName')}>
          <Named value={record.entityName} />
        </Field>
        <Field label={t('details.organization')}>
          <Named value={record.organizationName} />
        </Field>
        <Field label={t('details.school')}>
          <Named value={record.schoolName} />
        </Field>
        <Field label={t('details.entityKey')}>
          <Raw value={record.entityType} />
        </Field>
        <Field label={t('details.entityId')}>
          <Raw value={record.entityId} />
        </Field>
        <Field label={t('details.module')}>
          <Raw value={record.module} />
        </Field>
        {record.ipAddress ? (
          <Field label={t('details.ipAddress')}>
            <Raw value={record.ipAddress} />
          </Field>
        ) : null}
        {record.userAgent ? (
          <Field label={t('details.userAgent')}>
            <Raw value={record.userAgent} />
          </Field>
        ) : null}
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        <Snapshot title={t('details.before')} value={record.before} />
        <Snapshot title={t('details.after')} value={record.after} />
      </div>
    </div>
  );
}

/** `GET /audit-logs/{id}` of the ACTIVE organization: everything the API records about one entry. */
export function ActivityRecordDialog({ id, onClose }: { id: string | null; onClose: () => void }) {
  const record = useActivityRecord(id);
  return <ActivityRecordView id={id} record={record} onClose={onClose} />;
}

/**
 * The entry's details for a record query the caller owns (each area reads it
 * in its own scope): the record, a neutral "not available" for 404, an error
 * with retry, or loading.
 */
export function ActivityRecordView({
  id,
  record,
  onClose,
}: {
  id: string | null;
  record: Pick<
    UseQueryResult<AuditRecord>,
    'data' | 'error' | 'isError' | 'isFetching' | 'refetch'
  >;
  onClose: () => void;
}) {
  const { t } = useTranslation('activity');

  return (
    <Dialog
      open={id !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={t('details.title')}
      className="sm:max-w-2xl"
    >
      <div className="pb-2">
        {record.data ? (
          <RecordBody record={record.data} />
        ) : record.isError ? (
          <Alert
            tone="danger"
            title={
              hasErrorCode(record.error, 'AUDIT_RECORD_NOT_FOUND')
                ? t('details.notFound')
                : t('details.error')
            }
            action={
              hasErrorCode(record.error, 'AUDIT_RECORD_NOT_FOUND') ? undefined : (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={record.isFetching}
                  onClick={() => void record.refetch()}
                >
                  {record.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                  {t('actions.retry', { ns: 'common' })}
                </Button>
              )
            }
          >
            {hasErrorCode(record.error, 'AUDIT_RECORD_NOT_FOUND')
              ? null
              : getErrorMessage(record.error)}
          </Alert>
        ) : (
          <div role="status" className="space-y-3">
            <span className="sr-only">{t('loading')}</span>
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-32 w-full" />
          </div>
        )}
      </div>
    </Dialog>
  );
}
