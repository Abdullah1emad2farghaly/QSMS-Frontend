import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { Combobox, type ComboboxOption, type FieldControlProps } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useAllCollectors } from '@/features/billing';
import { useSchoolTeachers } from '@/features/teachers';

/**
 * Who did it (`filter[actorUserId]`): the signed-in manager, the school's
 * teachers and its linked collectors, by their ACCOUNT id. Other accounts
 * (parents, former staff) can still appear in the log; they are not offered.
 */
export function ActorChoice({
  value,
  onChange,
  ...control
}: Partial<FieldControlProps> & {
  value: string | null;
  onChange: (userId: string | null) => void;
}) {
  const { t } = useTranslation('schoolActivity');
  const { session } = useAuth();
  const teachers = useSchoolTeachers();
  const collectors = useAllCollectors();
  const options = useMemo<ComboboxOption[]>(() => {
    const list: ComboboxOption[] = [];
    const seen = new Set<string>();
    const add = (option: ComboboxOption) => {
      if (seen.has(option.value)) return;
      seen.add(option.value);
      list.push(option);
    };
    if (session) {
      add({
        value: session.user.id,
        label: t('actor.me'),
        ...(session.user.fullName ? { description: session.user.fullName } : {}),
      });
    }
    for (const teacher of teachers.data ?? []) {
      add({
        value: teacher.userId,
        label: teacher.name,
        description: t('actor.teacher'),
        keywords: [teacher.phone],
      });
    }
    for (const collector of collectors.data ?? []) {
      add({
        value: collector.userId,
        label: collector.name,
        description: t('actor.collector'),
        keywords: [collector.phone],
      });
    }
    return list;
  }, [session, teachers.data, collectors.data, t]);

  return (
    <Combobox
      {...control}
      value={value}
      onChange={(id) => onChange(id)}
      options={options}
      clearable
      loading={teachers.isLoading || collectors.isLoading}
      placeholder={t('actor.anyone')}
      searchPlaceholder={t('actor.search')}
      emptyMessage={t('actor.none')}
    />
  );
}
