import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { useSchoolParents } from '../hooks/useParents';
import type { Parent } from '../types/parent.types';

interface ParentPickerProps extends Partial<FieldControlProps> {
  value: string | null;
  onChange: (parent: Parent | null) => void;
  onBlur?: () => void;
  disabled?: boolean;
}

/**
 * Chooses one Parent actively linked to the ACTIVE school, from
 * `GET /parents/schools/{schoolId}` only (no other school or organization is
 * ever listed). The API has no search, so every page is loaded once and
 * filtered locally, by name or phone.
 */
export function ParentPicker({ value, onChange, onBlur, disabled, ...control }: ParentPickerProps) {
  const { t, i18n } = useTranslation('parents');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const parents = useSchoolParents();

  const byId = useMemo(
    () => new Map((parents.data ?? []).map((parent) => [parent.id, parent])),
    [parents.data],
  );
  const options = useMemo<ComboboxOption[]>(
    () =>
      (parents.data ?? []).map((parent) => ({
        value: parent.id,
        label: parent.name,
        description: t('picker.children', {
          count: parent.childrenCount,
          formatted: formatNumber(parent.childrenCount, language),
          phone: parent.phone,
        }),
        keywords: [parent.phone.replace(/\D/g, '')],
      })),
    [parents.data, t, language],
  );

  return (
    <Combobox
      {...control}
      value={value}
      onChange={(id) => onChange(id ? (byId.get(id) ?? null) : null)}
      onBlur={onBlur}
      options={options}
      loading={parents.isLoading}
      error={parents.isError ? getErrorMessage(parents.error) : null}
      onRetry={() => void parents.refetch()}
      disabled={disabled}
      placeholder={t('picker.placeholder')}
      searchPlaceholder={t('picker.search')}
      emptyMessage={t('picker.empty')}
    />
  );
}
