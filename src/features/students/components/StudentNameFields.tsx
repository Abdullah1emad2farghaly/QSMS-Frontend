import { Lock } from 'lucide-react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { FormField, Input } from '@/components/ui';

interface StudentNameFieldsProps {
  /** Parts 2 and 3 (the Parent's first and second names); null until a Parent is chosen. */
  family: [string, string] | null;
  ownInput: UseFormRegisterReturn;
  restInput: UseFormRegisterReturn;
  ownError: string | undefined;
  restError: string | undefined;
  /** The full name as it will be sent, or null while it cannot be composed. */
  preview: string | null;
}

/**
 * The student's name, built the way the API requires: the student's own first
 * name, then the Parent's first and second names (shown, never typed), then
 * any further parts. The composed name is previewed exactly as it is sent.
 */
export function StudentNameFields({
  family,
  ownInput,
  restInput,
  ownError,
  restError,
  preview,
}: StudentNameFieldsProps) {
  const { t } = useTranslation('students');
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-start">
        <FormField label={t('fields.ownName')} error={ownError} required>
          {(control) => <Input {...control} {...ownInput} maxLength={100} autoComplete="off" />}
        </FormField>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium" id="student-family-label">
            {t('fields.familyNames')}
          </span>
          <p
            aria-labelledby="student-family-label"
            className="flex h-11 items-center gap-2 rounded-lg border border-dashed border-input bg-muted/50 px-3 text-sm"
          >
            <Lock aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            {family ? (
              <span className="truncate font-medium">{family.join(' ')}</span>
            ) : (
              <span className="text-muted-foreground">{t('name.chooseParentFirst')}</span>
            )}
          </p>
        </div>

        <FormField label={t('fields.restOfName')} error={restError} optional>
          {(control) => <Input {...control} {...restInput} maxLength={200} autoComplete="off" />}
        </FormField>
      </div>

      <p className="text-sm text-pretty text-muted-foreground">{t('name.rule')}</p>
      {preview ? (
        <p className="rounded-lg bg-primary-soft/60 px-3 py-2 text-sm">
          <span className="text-muted-foreground">{t('name.preview')} </span>
          <span className="font-semibold break-words">{preview}</span>
        </p>
      ) : null}
    </div>
  );
}
