import { useTranslation } from 'react-i18next';

import { Alert, ConfirmDialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useApproveSchool } from '../hooks/useSchools';
import type { School } from '../types/school.types';

interface ApproveRequestDialogProps {
  school: School;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /schools/{id}/approve`, after confirmation. In one transaction the
 * school becomes ACTIVE and its requester (if any) becomes its manager.
 */
export function ApproveRequestDialog({ school, open, onOpenChange }: ApproveRequestDialogProps) {
  const { t } = useTranslation('schools');
  const approve = useApproveSchool(school.id);
  const hasRequester = school.applicantUserId !== null;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) approve.reset();
        onOpenChange(next);
      }}
      title={t('review.approve.title', { name: school.name })}
      description={
        hasRequester
          ? t('review.approve.descriptionWithRequester', {
              name: school.applicantName ?? t('review.theRequester'),
            })
          : t('review.approve.description')
      }
      confirmLabel={t('review.approve.confirm')}
      loading={approve.isPending}
      onConfirm={() => {
        if (approve.isPending) return;
        approve.mutate(undefined, {
          onSuccess: ({ school: approved, manager }) => {
            onOpenChange(false);
            approve.reset();
            toast.success(
              t('review.approve.done', { name: approved.name }),
              manager ? t('review.approve.doneWithManager') : undefined,
            );
          },
        });
      }}
    >
      {approve.isError ? <Alert tone="danger">{getErrorMessage(approve.error)}</Alert> : null}
    </ConfirmDialog>
  );
}
