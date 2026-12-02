import { useTranslation } from 'react-i18next';

import { Alert, ConfirmDialog } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useRevokeRegionManager } from '../hooks/useRegionManagers';
import type { RegionManagerAssignment } from '../types/region-manager.types';

interface RevokeRegionManagerDialogProps {
  assignment: RegionManagerAssignment;
  /** Display names, resolved by the page. */
  personName: string;
  areaName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** `DELETE /organizations/{id}/region-managers/{assignmentId}`: ends one assignment, keeps it as history. */
export function RevokeRegionManagerDialog({
  assignment,
  personName,
  areaName,
  open,
  onOpenChange,
}: RevokeRegionManagerDialogProps) {
  const { t } = useTranslation('managers');
  const revoke = useRevokeRegionManager();

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) revoke.reset();
        onOpenChange(next);
      }}
      title={t('revoke.title', { name: personName, area: areaName })}
      description={t('revoke.description')}
      confirmLabel={t('revoke.confirm')}
      tone="danger"
      loading={revoke.isPending}
      onConfirm={() => {
        if (revoke.isPending) return;
        revoke.mutate(assignment.id, {
          onSuccess: () => {
            onOpenChange(false);
            revoke.reset();
            toast.success(t('revoke.done', { name: personName, area: areaName }));
          },
        });
      }}
    >
      {revoke.isError ? <Alert tone="danger">{getErrorMessage(revoke.error)}</Alert> : null}
    </ConfirmDialog>
  );
}
