import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Alert, Button, Dialog, FormField, Input } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, fieldErrorMessage, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { useRegisterCollector } from '../hooks/useBilling';
import {
  COLLECTOR_CODE_FIELDS,
  COLLECTOR_FIELDS,
  registerCollectorSchema,
  type RegisterCollectorInput,
  type RegisterCollectorValues,
} from '../schemas/collector.schema';
import type { CollectorRegistration } from '../types/billing.types';

/**
 * Registers a Collector for the active school. A new phone gets a new account;
 * a known phone is reused only when its name matches, and that account is not
 * changed. No password is returned or shown: the outcome (`accountCreated`)
 * is handed back to the page.
 */
export function RegisterCollectorDialog({
  open,
  onOpenChange,
  onRegistered,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRegistered: (registration: CollectorRegistration) => void;
}) {
  const { t } = useTranslation('billing');
  const formId = useId();
  const register = useRegisterCollector();
  const form = useForm<RegisterCollectorInput, unknown, RegisterCollectorValues>({
    resolver: zodResolver(registerCollectorSchema),
    defaultValues: { name: '', phone: '' },
  });
  const errors = form.formState.errors;

  function close(next: boolean) {
    if (register.isPending) return;
    if (!next) {
      form.reset();
      register.reset();
    }
    onOpenChange(next);
  }

  const onSubmit = form.handleSubmit((values) => {
    if (register.isPending) return;
    register.mutate(values, {
      onSuccess: (registration) => {
        toast.success(t('collectors.register.done', { name: registration.collector.name }));
        onRegistered(registration);
        close(false);
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError, {
          fields: COLLECTOR_FIELDS,
          codeFields: COLLECTOR_CODE_FIELDS,
        });
      },
    });
  });

  const showBanner = register.isError && Object.keys(errors).length === 0;

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={t('collectors.register.title')}
      description={t('collectors.register.description')}
      footer={
        <>
          <Button variant="secondary" disabled={register.isPending} onClick={() => close(false)}>
            {t('actions.cancel', { ns: 'common' })}
          </Button>
          <Button type="submit" form={formId} loading={register.isPending}>
            {t('collectors.register.submit')}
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
          label={t('collectors.fields.name')}
          hint={t('collectors.register.nameHint')}
          error={fieldErrorMessage(errors.name)}
          required
        >
          {(control) => (
            <Input {...control} {...form.register('name')} maxLength={200} autoComplete="off" />
          )}
        </FormField>
        <FormField
          label={t('collectors.fields.phone')}
          hint={t('collectors.register.phoneHint')}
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
              maxLength={40}
              autoComplete="off"
              className="text-start"
            />
          )}
        </FormField>
        <Alert tone="info" title={t('collectors.register.accountTitle')}>
          {t('collectors.register.accountRules')}
        </Alert>
        {showBanner ? <Alert tone="danger">{getErrorMessage(register.error)}</Alert> : null}
      </form>
    </Dialog>
  );
}
