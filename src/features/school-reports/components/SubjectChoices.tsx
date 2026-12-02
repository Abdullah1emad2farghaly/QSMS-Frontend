import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { useSchoolGroups } from '@/features/groups';
import { getErrorMessage } from '@/lib/api';

import { useReportStudents } from '../hooks/useSchoolReports';

interface ChoiceProps extends Partial<FieldControlProps> {
  value: string | null;
  onChange: (id: string | null) => void;
  clearable?: boolean;
  placeholder?: string;
}

/**
 * A group of the active school, ACTIVE or ARCHIVED (`GET /groups/schools/{id}`,
 * every page; an archived group keeps its report). Searched in the list.
 */
export function GroupChoice({ value, onChange, clearable, placeholder, ...control }: ChoiceProps) {
  const { t } = useTranslation('schoolReports');
  const groups = useSchoolGroups();
  const options = useMemo<ComboboxOption[]>(
    () =>
      (groups.data ?? []).map((group) => ({
        value: group.id,
        label: group.name,
        description: [
          group.teacher?.name ?? t('choices.noTeacher'),
          t(`choices.groupStatus.${group.status}`),
        ].join(t('separator', { ns: 'reports' })),
      })),
    [groups.data, t],
  );
  return (
    <Combobox
      {...control}
      value={value}
      onChange={(id) => onChange(id)}
      options={options}
      clearable={clearable}
      loading={groups.isLoading}
      error={groups.isError ? getErrorMessage(groups.error) : null}
      onRetry={() => void groups.refetch()}
      placeholder={placeholder ?? t('choices.groupPlaceholder')}
      searchPlaceholder={t('subject.searchName', { ns: 'reports' })}
      emptyMessage={t('choices.noGroups')}
    />
  );
}

/**
 * A student of the active school, any status (`GET /students/schools/{id}`,
 * every page; an archived student keeps their report). Searched in the list.
 */
export function StudentChoice({
  value,
  onChange,
  clearable,
  placeholder,
  ...control
}: ChoiceProps) {
  const { t } = useTranslation('schoolReports');
  const students = useReportStudents();
  const options = useMemo<ComboboxOption[]>(
    () =>
      (students.data ?? []).map((student) => ({
        value: student.id,
        label: student.fullName,
        description: [
          student.groupName,
          t(`subject.studentStatus.${student.status}`, { ns: 'reports' }),
        ]
          .filter(Boolean)
          .join(t('separator', { ns: 'reports' })),
      })),
    [students.data, t],
  );
  return (
    <Combobox
      {...control}
      value={value}
      onChange={(id) => onChange(id)}
      options={options}
      clearable={clearable}
      loading={students.isLoading}
      error={students.isError ? getErrorMessage(students.error) : null}
      onRetry={() => void students.refetch()}
      placeholder={placeholder ?? t('choices.studentPlaceholder')}
      searchPlaceholder={t('subject.searchName', { ns: 'reports' })}
      emptyMessage={t('choices.noStudents')}
    />
  );
}
