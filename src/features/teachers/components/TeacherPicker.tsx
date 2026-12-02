import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

import { useSchoolTeachers } from '../hooks/useTeachers';

const NONE: readonly string[] = [];

interface TeacherPickerProps extends Partial<FieldControlProps> {
  value: string | null;
  onChange: (teacherId: string | null) => void;
  onBlur?: () => void;
  /** Teachers not offered (e.g. the group's current Teacher). */
  excludeIds?: readonly string[];
  clearable?: boolean;
  placeholder?: string;
}

/**
 * Chooses one Teacher actively linked to the ACTIVE school, from
 * `GET /teachers/schools/{schoolId}` only. The API has no search, so every
 * page is loaded once and filtered locally by name or phone; each option shows
 * the groups the Teacher teaches here (`groupsCount`, as returned).
 */
export function TeacherPicker({
  value,
  onChange,
  onBlur,
  excludeIds = NONE,
  clearable,
  placeholder,
  ...control
}: TeacherPickerProps) {
  const { t, i18n } = useTranslation('teachers');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const teachers = useSchoolTeachers();

  const options = useMemo<ComboboxOption[]>(
    () =>
      (teachers.data ?? [])
        .filter((teacher) => !excludeIds.includes(teacher.id))
        .map((teacher) => ({
          value: teacher.id,
          label: teacher.name,
          description:
            teacher.groupsCount === 0
              ? t('picker.noGroups', { phone: teacher.phone })
              : t('picker.groups', {
                  count: teacher.groupsCount,
                  formatted: formatNumber(teacher.groupsCount, language),
                  phone: teacher.phone,
                }),
          keywords: [teacher.phone.replace(/\D/g, '')],
        })),
    [teachers.data, excludeIds, t, language],
  );

  return (
    <Combobox
      {...control}
      value={value}
      onChange={(id) => onChange(id)}
      onBlur={onBlur}
      options={options}
      clearable={clearable}
      loading={teachers.isLoading}
      error={teachers.isError ? getErrorMessage(teachers.error) : null}
      onRetry={() => void teachers.refetch()}
      placeholder={placeholder ?? t('picker.placeholder')}
      searchPlaceholder={t('picker.search')}
      emptyMessage={t('picker.empty')}
    />
  );
}
