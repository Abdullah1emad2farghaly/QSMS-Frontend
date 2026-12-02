import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { DetailSection, PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button } from '@/components/ui';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { GroupFormFields } from '../components/GroupFormFields';
import { useCreateGroup } from '../hooks/useGroups';
import {
  groupFormSchema,
  type GroupFormInput,
  type GroupFormValues,
} from '../schemas/group.schema';
import { GROUP_CODE_FIELDS, GROUP_FIELDS } from '../utils/group-errors';

const cancelClassName =
  'inline-flex h-11 items-center justify-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * `POST /groups` in the active school: a name unique among its ACTIVE groups,
 * the learning mode, the progression, the starting surah and an optional
 * Teacher of the school. The schedule is set afterwards, on the group's page.
 */
export default function CreateGroupPage() {
  const { t } = useTranslation('groups');
  const navigate = useNavigate();
  const schoolId = useActiveSchoolId();
  const create = useCreateGroup();
  const form = useForm<GroupFormInput, unknown, GroupFormValues>({
    resolver: zodResolver(groupFormSchema),
    defaultValues: {
      name: '',
      learningMode: null,
      progression: null,
      startingSurah: null,
      teacherId: null,
    },
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit(
    ({ name, learningMode, progression, startingSurah, teacherId }) => {
      if (schoolId === null || create.isPending) return;
      if (learningMode === null || progression === null || startingSurah === null) return;
      create.mutate(
        { schoolId, name, learningMode, progression, startingSurah, teacherId },
        {
          onSuccess: (group) => {
            toast.success(t('create.done', { name: group.name }), t('create.doneDetail'));
            void navigate(SCHOOL_AREA_ROUTES.group(group.id), { replace: true });
          },
          onError: (error) => {
            applyServerFieldErrors(error, form.setError, {
              fields: GROUP_FIELDS,
              codeFields: GROUP_CODE_FIELDS,
            });
          },
        },
      );
    },
  );

  const showBanner = create.isError && Object.keys(errors).length === 0;

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title={t('create.title')} description={t('create.description')} />
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-6">
        <DetailSection headingId="create-group" title={t('create.sectionTitle')}>
          <div className="px-5 py-5">
            <GroupFormFields form={form} withTeacher />
          </div>
        </DetailSection>

        {showBanner ? <Alert tone="danger">{getErrorMessage(create.error)}</Alert> : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to={SCHOOL_AREA_ROUTES.GROUPS} className={cancelClassName}>
            {t('actions.cancel', { ns: 'common' })}
          </Link>
          <Button type="submit" size="lg" loading={create.isPending}>
            {t('create.submit')}
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}
