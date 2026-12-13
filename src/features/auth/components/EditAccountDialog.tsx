import type { UseMutationResult } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { Alert, Button, Dialog, FormField, Input } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { accountNameSchema, nameParts, phoneSchema } from '../schemas/credentials.schema';

const accountSchema = z.object({ name: accountNameSchema, phone: phoneSchema });
type AccountInput = z.input<typeof accountSchema>;
type AccountValues = z.output<typeof accountSchema>;

/** The body of `PATCH /teachers/{id}` and `PATCH /parents/{id}` (name / phone): only what changed. */
export interface AccountChanges {
  name?: string;
  phone?: string;
}

interface EditAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** The person's current name and phone (E.164), as the API returned them. */
  name: string;
  phone: string;
  /** Saves the changes; answers with the saved person. */
  save: UseMutationResult<{ name: string }, unknown, AccountChanges>;
  /** Business codes that belong to the name or the phone field (e.g. `INVALID_TEACHER_NAME`). */
  codeFields: Readonly<Record<string, 'name' | 'phone'>>;
  /** Shown under the fields, e.g. what a new name does not change. */
  note?: string;
}

/**
 * Corrects the name (exactly three parts) and the phone of a Teacher's or a
 * Parent's login account. Both live on the ACCOUNT: a new phone becomes the
 * sign-in number and signs the person out everywhere, which is said before
 * saving. Only the values that differ are sent; an account shared with
 * schools the caller does not manage, or holding another role, is refused by
 * the API with its own message.
 */
export function EditAccountDialog({
  open,
  onOpenChange,
  title,
  name,
  phone,
  save,
  codeFields,
  note,
}: EditAccountDialogProps) {
  const { t } = useTranslation('common');
  const formId = useId();
  const form = useForm<AccountInput, unknown, AccountValues>({
    resolver: zodResolver(accountSchema),
    values: { name, phone },
  });
  const errors = form.formState.errors;
  const typedPhone = useWatch({ control: form.control, name: 'phone' });
  const phoneChanged = typedPhone.trim() !== phone;

  function close(next: boolean) {
    if (save.isPending) return;
    if (!next) {
      save.reset();
      form.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit((values) => {
    if (save.isPending) return;
    const body: AccountChanges = {};
    if (values.name !== nameParts(name).join(' ')) body.name = values.name;
    if (values.phone.trim() !== phone) body.phone = values.phone.trim();
    if (Object.keys(body).length === 0) {
      close(false);
      toast.info(t('account.nothingChanged'));
      return;
    }
    save.mutate(body, {
      onSuccess: (saved) => {
        close(false);
        toast.success(
          body.phone
            ? t('account.savedPhone', { name: saved.name })
            : t('account.saved', { name: saved.name }),
        );
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError, {
          fields: ['name', 'phone'],
          codeFields: {
            ...codeFields,
            USER_PHONE_ALREADY_EXISTS: 'phone',
            INVALID_PHONE_NUMBER: 'phone',
          },
        });
      },
    });
  });

  const showBanner = save.isError && Object.keys(errors).length === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={title}
      description={t('account.description')}
      footer={
        <>
          <Button variant="secondary" disabled={save.isPending} onClick={() => close(false)}>
            {t('actions.cancel')}
          </Button>
          <Button type="submit" form={formId} loading={save.isPending}>
            {t('account.save')}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => void onSubmit(event)}
        className="space-y-5 pb-2"
      >
        <FormField
          label={t('account.name')}
          hint={t('account.nameHint')}
          error={fieldErrorMessage(errors.name)}
          required
        >
          {(control) => <Input {...control} {...form.register('name')} autoComplete="off" />}
        </FormField>
        <FormField
          label={t('account.phone')}
          hint={t('account.phoneHint')}
          error={fieldErrorMessage(errors.phone)}
          required
        >
          {(control) => (
            <Input
              {...control}
              {...form.register('phone')}
              type="tel"
              inputMode="tel"
              dir="ltr"
              autoComplete="off"
              className="text-start tabular-nums sm:max-w-72"
            />
          )}
        </FormField>
        {note ? <Alert tone="info">{note}</Alert> : null}
        {phoneChanged ? (
          <Alert tone="warning" title={t('account.phoneWarningTitle')}>
            {t('account.phoneWarning')}
          </Alert>
        ) : null}
        {showBanner ? <Alert tone="danger">{getErrorMessage(save.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}
