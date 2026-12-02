import { useTranslation } from 'react-i18next';

import { Alert, ConfirmDialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useEndSchoolManager } from '../hooks/useSchools';
import type { School, SchoolManagerAssignment } from '../types/school.types';

interface EndManagerDialogProps {
  school: School;
  manager: SchoolManagerAssignment;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `DELETE /schools/{id}/manager`: ends the manager link only. The account
 * stays; the School manager role is removed only when they manage no other school.
 */
export function EndManagerDialog({ school, manager, open, onOpenChange }: EndManagerDialogProps) {
  const { t } = useTranslation('schools');
  const end = useEndSchoolManager(school.id);
  const name = manager.user?.fullName ?? manager.user?.phone ?? t('managerActions.end.thisManager');

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) end.reset();
        onOpenChange(next);
      }}
      title={t('managerActions.end.title', { name, school: school.name })}
      description={t('managerActions.end.description')}
      confirmLabel={t('managerActions.end.confirm')}
      tone="danger"
      loading={end.isPending}
      onConfirm={() => {
        if (end.isPending) return;
        end.mutate(undefined, {
          onSuccess: () => {
            onOpenChange(false);
            end.reset();
            toast.success(t('managerActions.end.done', { name, school: school.name }));
          },
        });
      }}
    >
      {end.isError ? <Alert tone="danger">{getErrorMessage(end.error)}</Alert> : null}
    </ConfirmDialog>
  );
}
