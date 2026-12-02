import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Alert, ConfirmDialog } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useUnlinkParent } from '../hooks/useParents';
import type { Parent } from '../types/parent.types';

interface UnlinkParentDialogProps {
  parent: Parent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `DELETE /parents/{id}/schools/{schoolId}` for the active school, after
 * confirmation. The API refuses while the Parent has students here
 * (`PARENT_HAS_STUDENTS_IN_SCHOOL`); the account and other schools are untouched.
 */
export function UnlinkParentDialog({ parent, open, onOpenChange }: UnlinkParentDialogProps) {
  const { t } = useTranslation('parents');
  const navigate = useNavigate();
  const unlink = useUnlinkParent(parent.id);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) unlink.reset();
        onOpenChange(next);
      }}
      title={t('unlink.title', { name: parent.name })}
      description={t('unlink.description')}
      confirmLabel={t('unlink.confirm')}
      tone="danger"
      loading={unlink.isPending}
      onConfirm={() =>
        unlink.mutate(undefined, {
          onSuccess: () => {
            onOpenChange(false);
            toast.success(t('unlink.done', { name: parent.name }));
            void navigate(SCHOOL_AREA_ROUTES.PARENTS, { replace: true });
          },
        })
      }
    >
      {unlink.isError ? <Alert tone="danger">{getErrorMessage(unlink.error)}</Alert> : null}
    </ConfirmDialog>
  );
}
