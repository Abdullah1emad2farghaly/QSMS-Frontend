import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';

import { useOrganizationTeachers, useReportGroups, useReportStudents } from '../hooks/useReports';
import type { OrganizationTeacher, SelectorGroup, SelectorStudent } from '../types/report.types';

const SEARCH_DELAY_MS = 300;

function useDebouncedSearch() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const next = query.trim();
    if (next === search) return undefined;
    const timer = window.setTimeout(() => setSearch(next), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query, search]);
  return { setQuery, search };
}

/** Keeps the chosen item listed after another search, so the trigger still names it. */
function withSelected<TOption extends ComboboxOption>(
  options: TOption[],
  selected: TOption | null,
): TOption[] {
  return selected && !options.some((option) => option.value === selected.value)
    ? [selected, ...options]
    : options;
}

interface StudentOption extends ComboboxOption {
  student: SelectorStudent;
}

/** A student of one school of the active organization (`GET /reports/schools/{schoolId}/students`, every status). */
export function StudentPicker({
  schoolId,
  value,
  onChange,
  ...control
}: Partial<FieldControlProps> & {
  schoolId: string | null;
  value: SelectorStudent | null;
  onChange: (student: SelectorStudent | null) => void;
}) {
  const { t } = useTranslation('reports');
  const { setQuery, search } = useDebouncedSearch();
  const students = useReportStudents(schoolId, search);
  const options = useMemo(() => {
    const toOption = (student: SelectorStudent): StudentOption => ({
      value: student.id,
      label: student.fullName,
      description: [student.currentGroupName, t(`subject.studentStatus.${student.status}`)]
        .filter(Boolean)
        .join(t('separator')),
      student,
    });
    return withSelected((students.data?.items ?? []).map(toOption), value ? toOption(value) : null);
  }, [students.data, value, t]);

  return (
    <Combobox<StudentOption>
      {...control}
      value={value?.id ?? null}
      onChange={(_, option) => onChange(option?.student ?? null)}
      options={options}
      filter="none"
      onSearchChange={setQuery}
      disabled={schoolId === null}
      loading={students.isFetching}
      error={students.isError ? getErrorMessage(students.error) : null}
      onRetry={() => void students.refetch()}
      placeholder={
        schoolId === null ? t('subject.chooseSchoolFirst') : t('subject.studentPlaceholder')
      }
      searchPlaceholder={t('subject.searchName')}
      emptyMessage={search ? t('subject.noMatch') : t('subject.noStudents')}
    />
  );
}

interface GroupOption extends ComboboxOption {
  group: SelectorGroup;
}

/** A group of one school of the active organization (`GET /reports/schools/{schoolId}/groups`, active and archived). */
export function GroupPicker({
  schoolId,
  value,
  onChange,
  ...control
}: Partial<FieldControlProps> & {
  schoolId: string | null;
  value: SelectorGroup | null;
  onChange: (group: SelectorGroup | null) => void;
}) {
  const { t } = useTranslation('reports');
  const { setQuery, search } = useDebouncedSearch();
  const groups = useReportGroups(schoolId, search);
  const options = useMemo(() => {
    const toOption = (group: SelectorGroup): GroupOption => ({
      value: group.id,
      label: group.name,
      description: [group.teacherName, t(`subject.groupStatus.${group.status}`)]
        .filter(Boolean)
        .join(t('separator')),
      group,
    });
    return withSelected((groups.data?.items ?? []).map(toOption), value ? toOption(value) : null);
  }, [groups.data, value, t]);

  return (
    <Combobox<GroupOption>
      {...control}
      value={value?.id ?? null}
      onChange={(_, option) => onChange(option?.group ?? null)}
      options={options}
      filter="none"
      onSearchChange={setQuery}
      disabled={schoolId === null}
      loading={groups.isFetching}
      error={groups.isError ? getErrorMessage(groups.error) : null}
      onRetry={() => void groups.refetch()}
      placeholder={
        schoolId === null ? t('subject.chooseSchoolFirst') : t('subject.groupPlaceholder')
      }
      searchPlaceholder={t('subject.searchName')}
      emptyMessage={search ? t('subject.noMatch') : t('subject.noGroups')}
    />
  );
}

interface TeacherOption extends ComboboxOption {
  teacher: OrganizationTeacher;
}

/**
 * A teacher of the active organization (`GET /teachers/organizations/{id}`,
 * every page). That endpoint has no search, so the full list is searched here.
 */
export function TeacherPicker({
  value,
  onChange,
  ...control
}: Partial<FieldControlProps> & {
  value: OrganizationTeacher | null;
  onChange: (teacher: OrganizationTeacher | null) => void;
}) {
  const { t } = useTranslation('reports');
  const teachers = useOrganizationTeachers();
  const options = useMemo<TeacherOption[]>(
    () =>
      (teachers.data ?? []).map((teacher) => ({
        value: teacher.id,
        label: teacher.name,
        description: `⁦${teacher.phone}⁩`,
        keywords: [teacher.phone],
        teacher,
      })),
    [teachers.data],
  );

  return (
    <Combobox<TeacherOption>
      {...control}
      value={value?.id ?? null}
      onChange={(_, option) => onChange(option?.teacher ?? null)}
      options={options}
      loading={teachers.isLoading}
      error={teachers.isError ? getErrorMessage(teachers.error) : null}
      onRetry={() => void teachers.refetch()}
      placeholder={t('subject.teacherPlaceholder')}
      searchPlaceholder={t('subject.searchNameOrPhone')}
      emptyMessage={t('subject.noTeachers')}
    />
  );
}
