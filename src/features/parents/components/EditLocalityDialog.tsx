import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, Input } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { useUpdateParentLocality } from '../hooks/useParents';
import {
  updateLocalitySchema,
  type UpdateLocalityInput,
  type UpdateLocalityValues,
} from '../schemas/parent.schema';
import type { Parent } from '../types/parent.types';

interface EditLocalityDialogProps {
  parent: Parent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `PATCH /parents/{id}`: the only part of the address the School Manager types.
 * The area follows the school; the name and phone belong to the account and
 * are never changed here. A blank locality clears it.
 */
export function EditLocalityDialog({ parent, open, onOpenChange }: EditLocalityDialogProps) {
  const { t } = useTranslation('parents');
  const formId = useId();
  const update = useUpdateParentLocality(parent.id);
  const form = useForm<UpdateLocalityInput, unknown, UpdateLocalityValues>({
    resolver: zodResolver(updateLocalitySchema),
    values: { villageName: parent.address.villageName ?? '' },
  });
  const error = form.formState.errors.villageName;

  function close(next: boolean) {
    if (update.isPending) return;
    if (!next) {
      update.reset();
      form.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit((values) => {
    if (update.isPending) return;
    update.mutate(values.villageName === '' ? null : values.villageName, {
      onSuccess: (updated) => {
        close(false);
        toast.success(t('locality.done', { name: updated.name }));
      },
      onError: (failure) => {
        applyServerFieldErrors(failure, form.setError, {
          fields: ['villageName'],
          codeFields: { INVALID_PARENT_ADDRESS: 'villageName', PARENT_UPDATE_EMPTY: 'villageName' },
        });
      },
    });
  });

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('locality.title', { name: parent.name })}
      description={t('locality.description')}
      footer={
        <>
          <Button variant="secondary" disabled={update.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={update.isPending}>
            {t('locality.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-4 pb-2"
      >
        <FormField
          label={t('fields.locality')}
          hint={t('locality.hint')}
          error={fieldErrorMessage(error)}
          optional
        >
          {(control) => (
            <Input
              {...control}
              {...form.register('villageName')}
              maxLength={200}
              autoComplete="off"
            />
          )}
        </FormField>
        {update.isError && !error ? (
          <Alert tone="danger">{getErrorMessage(update.error)}</Alert>
        ) : null}
      </form>
    </Dialog>
  );
}
