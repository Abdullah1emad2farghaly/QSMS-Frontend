import { useTranslation } from 'react-i18next';

import { Alert, ConfirmDialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useSchoolStatusChange } from '../hooks/useSchools';
import type { School } from '../types/school.types';

interface StatusChangeDialogProps {
  school: School;
  change: 'deactivate' | 'reactivate';
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** `POST /schools/{id}/deactivate` or `/reactivate`, after confirmation. */
export function StatusChangeDialog({
  school,
  change,
  open,
  onOpenChange,
}: StatusChangeDialogProps) {
  const { t } = useTranslation('schools');
  const mutation = useSchoolStatusChange(school.id);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) mutation.reset();
        onOpenChange(next);
      }}
      title={t(`statusChange.${change}.title`, { name: school.name })}
      description={t(`statusChange.${change}.description`)}
      confirmLabel={t(`statusChange.${change}.confirm`)}
      tone={change === 'deactivate' ? 'danger' : 'primary'}
      loading={mutation.isPending}
      onConfirm={() =>
        mutation.mutate(change, {
          onSuccess: (updated) => {
            onOpenChange(false);
            mutation.reset();
            toast.success(t(`statusChange.${change}.done`, { name: updated.name }));
          },
        })
      }
    >
      {mutation.isError ? <Alert tone="danger">{getErrorMessage(mutation.error)}</Alert> : null}
    </ConfirmDialog>
  );
}
