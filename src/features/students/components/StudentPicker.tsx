import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';

import { useActiveSchoolStudents } from '../hooks/useStudents';

const NONE: readonly string[] = [];

interface StudentPickerProps extends Partial<FieldControlProps> {
  value: string | null;
  onChange: (studentId: string | null) => void;
  onBlur?: () => void;
  /** Students not offered (e.g. those already shown in the group). */
  excludeIds?: readonly string[];
  /**
   * Students already in a group are listed last and cannot be chosen (a
   * student is in one group at a time; they are moved from their group).
   */
  onlyWithoutGroup?: boolean;
}

/**
 * Chooses one ACTIVE student of the ACTIVE school, from
 * `GET /students/schools/{schoolId}?filter[status]=ACTIVE` only. The API has
 * no search, so every page is loaded once and filtered locally by name or
 * National ID. Each student shows their current group (`groupName`).
 */
export function StudentPicker({
  value,
  onChange,
  onBlur,
  excludeIds = NONE,
  onlyWithoutGroup = false,
  ...control
}: StudentPickerProps) {
  const { t } = useTranslation('students');
  const students = useActiveSchoolStudents();

  const options = useMemo<ComboboxOption[]>(
    () =>
      (students.data ?? [])
        .filter((student) => !excludeIds.includes(student.id))
        .map((student) => {
          const taken = onlyWithoutGroup && student.groupId !== null;
          return {
            value: student.id,
            label: student.fullName,
            description:
              student.groupName === null
                ? t('picker.noGroup', { nationalId: student.nationalId })
                : t(taken ? 'picker.alreadyInGroup' : 'picker.inGroup', {
                    group: student.groupName,
                    nationalId: student.nationalId,
                  }),
            keywords: [student.nationalId],
            disabled: taken,
          };
        })
        // Stable sort: the students who can be chosen first, each part in name order.
        .sort((a, b) => Number(a.disabled) - Number(b.disabled)),
    [students.data, excludeIds, onlyWithoutGroup, t],
  );

  return (
    <Combobox
      {...control}
      value={value}
      onChange={(id) => onChange(id)}
      onBlur={onBlur}
      options={options}
      loading={students.isLoading}
      error={students.isError ? getErrorMessage(students.error) : null}
      onRetry={() => void students.refetch()}
      placeholder={t('picker.placeholder')}
      searchPlaceholder={t('picker.search')}
      emptyMessage={t('picker.empty')}
    />
  );
}
