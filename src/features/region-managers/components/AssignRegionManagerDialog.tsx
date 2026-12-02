import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField } from '@/components/ui';
import { OrganizationUserPicker, type OrganizationUser } from '@/features/organizations';
import type { AdministrativeUnit } from '@/features/reference-data';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useAssignRegionManager } from '../hooks/useRegionManagers';
import { AreaPicker } from './AreaPicker';

interface AssignRegionManagerDialogProps {
  countryId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `POST /organizations/{id}/region-managers` with `{ userId, administrativeUnitId }`.
 * The API checks the person (`REGION_MANAGER_NOT_ELIGIBLE`), the area
 * (`ADMINISTRATIVE_UNIT_NOT_ASSIGNABLE`, …) and overlaps with the person's other
 * areas (`REGION_ASSIGNMENT_OVERLAP`); its answer is shown as is.
 */
export function AssignRegionManagerDialog({
  countryId,
  open,
  onOpenChange,
}: AssignRegionManagerDialogProps) {
  const { t } = useTranslation('managers');
  const [user, setUser] = useState<OrganizationUser | null>(null);
  const [area, setArea] = useState<AdministrativeUnit[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const assign = useAssignRegionManager();
  const unit = area.at(-1);

  function close(next: boolean) {
    if (assign.isPending) return;
    if (!next) {
      setUser(null);
      setArea([]);
      setSubmitted(false);
      assign.reset();
    }
    onOpenChange(next);
  }

  function submit() {
    setSubmitted(true);
    if (!user || !unit || assign.isPending) return;
    assign.mutate(
      { userId: user.id, administrativeUnitId: unit.id },
      {
        onSuccess: () => {
          close(false);
          toast.success(t('assign.done', { name: user.fullName ?? user.phone, area: unit.name }));
        },
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('assign.title')}
      description={t('assign.description')}
      footer={
        <>
          <Button variant="secondary" disabled={assign.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button loading={assign.isPending} onClick={submit}>
            {t('assign.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-5 pb-2">
        <FormField
          label={t('assign.user')}
          error={submitted && !user ? t('assign.userRequired') : undefined}
          required
        >
          {(control) => (
            <OrganizationUserPicker
              {...control}
              value={user}
              onChange={(next) => {
                setUser(next);
                assign.reset();
              }}
            />
          )}
        </FormField>
        <AreaPicker
          countryId={countryId}
          value={area}
          onChange={(next) => {
            setArea(next);
            assign.reset();
          }}
          error={submitted && !unit ? t('assign.areaRequired') : undefined}
        />
        {user && unit ? (
          <p className="rounded-xl bg-muted/60 px-4 py-3 text-sm">
            {t('assign.summary', { name: user.fullName ?? user.phone, area: unit.name })}
          </p>
        ) : null}
        {assign.isError ? <Alert tone="danger">{getErrorMessage(assign.error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
