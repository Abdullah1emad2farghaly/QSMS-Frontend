import { useTranslation } from 'react-i18next';

import { FormField, fieldControlClassName } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

import { MAX_GROUP_REASON_LENGTH } from '../types/group.types';

interface ReasonFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string | undefined;
  hint?: string;
}

/** A free-text reason (at most 500 characters, as the API allows), with its count. */
export function ReasonField({ label, value, onChange, required, error, hint }: ReasonFieldProps) {
  const { t, i18n } = useTranslation('groups');
  const count = new Intl.NumberFormat(i18n.resolvedLanguage ?? i18n.language);
  const counter = t('reason.counter', {
    used: count.format(value.length),
    max: count.format(MAX_GROUP_REASON_LENGTH),
  });

  return (
    <FormField
      label={label}
      hint={hint ? `${hint} ${counter}` : counter}
      error={error}
      required={required}
      optional={!required}
    >
      {(control) => (
        <textarea
          {...control}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MAX_GROUP_REASON_LENGTH}
          rows={3}
          className={cn(fieldControlClassName, 'h-auto min-h-24 resize-y py-2.5')}
        />
      )}
    </FormField>
  );
}
