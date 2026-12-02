import { useId, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useArchiveGroup } from '../hooks/useGroups';
import type { Group } from '../types/group.types';
import { ReasonField } from './ReasonField';

interface ArchiveGroupDialogProps {
  group: Group;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /groups/{id}/archive` after confirmation, with an optional reason. The
 * dialog says what the API does in the same transaction: every student leaves
 * the group, the schedule slots are retired, and the group becomes read-only.
 */
export function ArchiveGroupDialog({ group, open, onOpenChange }: ArchiveGroupDialogProps) {
  const { t, i18n } = useTranslation('groups');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const formId = useId();
  const [reason, setReason] = useState('');
  const archive = useArchiveGroup(group.id);
  const reasonError = hasErrorCode(archive.error, 'INVALID_GROUP_REASON')
    ? getErrorMessage(archive.error)
    : undefined;

  function close(next: boolean) {
    if (archive.isPending) return;
    if (!next) {
      setReason('');
      archive.reset();
    }
    onOpenChange(next);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (archive.isPending) return;
    const trimmed = reason.trim();
    archive.mutate(trimmed === '' ? null : trimmed, {
      onSuccess: (archived) => {
        close(false);
        toast.success(t('archive.done', { name: archived.name }));
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('archive.title', { name: group.name })}
      description={t('archive.description')}
      footer={
        <>
          <Button variant="secondary" disabled={archive.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} variant="danger" loading={archive.isPending}>
            {t('archive.confirm')}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={submit} className="space-y-4 pb-2">
        <Alert tone="warning" title={t('archive.finalTitle')}>
          <ul className="list-disc space-y-1 ps-4">
            <li>
              {t('archive.students', {
                count: group.studentsCount,
                formatted: formatNumber(group.studentsCount, language),
              })}
            </li>
            <li>{t('archive.slots')}</li>
            <li>{t('archive.readOnly')}</li>
          </ul>
        </Alert>
        <ReasonField
          label={t('archive.reason')}
          value={reason}
          onChange={setReason}
          error={reasonError}
        />
        {archive.isError && !reasonError ? (
          <Alert tone="danger">{getErrorMessage(archive.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
