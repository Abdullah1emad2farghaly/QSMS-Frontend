import { useTranslation } from 'react-i18next';

import { FormField } from '@/components/ui';

import type { SchoolReportFiltersState } from '../hooks/useSchoolReportFilters';
import { GroupChoice } from './SubjectChoices';

/** The API's optional `groupId` filter of the learning reports (the group of each record at the time). */
export function GroupFilter({ state }: { state: SchoolReportFiltersState }) {
  const { t } = useTranslation('schoolReports');
  return (
    <FormField label={t('filters.group')} hint={t('filters.groupHint')} optional>
      {(control) => (
        <GroupChoice
          {...control}
          value={state.filters.group}
          onChange={(group) => state.update({ group })}
          clearable
          placeholder={t('filters.allGroups')}
        />
      )}
    </FormField>
  );
}
