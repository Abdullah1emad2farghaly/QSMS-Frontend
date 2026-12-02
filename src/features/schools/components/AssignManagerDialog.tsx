import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField } from '@/components/ui';
import { OrganizationUserPicker, type OrganizationUser } from '@/features/organizations';
import { getErrorMessage } from '@/lib/api';
import { toast } from '@/stores/toast.store';

import { useAssignSchoolManager } from '../hooks/useSchools';
import type { School } from '../types/school.types';

interface AssignManagerDialogProps {
  school: School;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PUT /schools/{id}/manager` for an ACTIVE school without a manager. The
 * candidate is any account linked to the organization; the API decides whether
 * it is eligible (422 `SCHOOL_MANAGER_NOT_ELIGIBLE`) and grants the School
 * manager role when the user lacks it.
 */
export function AssignManagerDialog({ school, open, onOpenChange }: AssignManagerDialogProps) {
  const { t } = useTranslation('schools');
  const [user, setUser] = useState<OrganizationUser | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const assign = useAssignSchoolManager(school.id);
  const missing = submitted && user === null;

  function close(next: boolean) {
    if (assign.isPending) return;
    if (!next) {
      setUser(null);
      setSubmitted(false);
      assign.reset();
    }
    onOpenChange(next);
  }

  function submit() {
    setSubmitted(true);
    if (!user || assign.isPending) return;
    assign.mutate(user.id, {
      onSuccess: () => {
        close(false);
        toast.success(
          t('managerActions.assign.done', {
            name: user.fullName ?? user.phone,
            school: school.name,
          }),
        );
      },
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('managerActions.assign.title')}
      description={t('managerActions.assign.description', { school: school.name })}
      footer={
        <>
          <Button variant="secondary" disabled={assign.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button loading={assign.isPending} onClick={submit}>
            {t('managerActions.assign.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-2">
        <FormField
          label={t('managerActions.assign.user')}
          hint={t('managerActions.assign.userHint')}
          error={missing ? t('managerActions.assign.userRequired') : undefined}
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
        {user ? (
          <p className="rounded-xl bg-muted/60 px-4 py-3 text-sm">
            {t('managerActions.assign.summary', {
              name: user.fullName ?? user.phone,
              school: school.name,
            })}
          </p>
        ) : null}
        {assign.isError ? <Alert tone="danger">{getErrorMessage(assign.error)}</Alert> : null}
      </div>
    </Dialog>
  );
}
