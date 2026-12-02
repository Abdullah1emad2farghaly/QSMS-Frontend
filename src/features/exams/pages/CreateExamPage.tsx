import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';

import { DetailSection, PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button } from '@/components/ui';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { applyServerFieldErrors, zodResolver } from '@/lib/forms';
import { toast } from '@/stores/toast.store';

import { ExamFormFields } from '../components/ExamFormFields';
import { useCreateExam } from '../hooks/useExams';
import { examFormSchema, type ExamFormInput, type ExamFormValues } from '../schemas/exam.schema';
import { EXAM_CODE_FIELDS, EXAM_FORM_FIELDS } from '../utils/exam-display';
import { EMPTY_EXAM_FORM, toCreateRequest } from '../utils/exam-form';

const cancelClassName =
  'inline-flex h-11 items-center justify-center rounded-lg border border-input bg-surface px-4 text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/**
 * `POST /exams` in the active school: a new DRAFT (scheduling is a separate
 * step, on the exam's page). Targets, times in Africa/Cairo, question count,
 * one maximum score per question, and optional examiners.
 */
export default function CreateExamPage() {
  const { t } = useTranslation('exams');
  const navigate = useNavigate();
  const schoolId = useActiveSchoolId();
  const create = useCreateExam();
  const form = useForm<ExamFormInput, unknown, ExamFormValues>({
    resolver: zodResolver(examFormSchema),
    defaultValues: EMPTY_EXAM_FORM,
  });
  const errors = form.formState.errors;

  const onSubmit = form.handleSubmit((values) => {
    if (schoolId === null || create.isPending) return;
    create.mutate(toCreateRequest(values, schoolId), {
      onSuccess: (exam) => {
        toast.success(t('create.done'), t('create.doneDetail'));
        void navigate(SCHOOL_AREA_ROUTES.exam(exam.id), { replace: true });
      },
      onError: (error) => {
        applyServerFieldErrors(error, form.setError, {
          fields: EXAM_FORM_FIELDS,
          codeFields: EXAM_CODE_FIELDS,
        });
      },
    });
  });

  const showBanner = create.isError && Object.keys(errors).length === 0;

  return (
    <PageContainer className="max-w-3xl">
      <PageHeader title={t('create.title')} description={t('create.description')} />
      <form noValidate onSubmit={(event) => void onSubmit(event)} className="space-y-6">
        <DetailSection headingId="create-exam" title={t('create.sectionTitle')}>
          <div className="px-5 py-5">
            <ExamFormFields form={form} withExaminers />
          </div>
        </DetailSection>

        {showBanner ? <Alert tone="danger">{getErrorMessage(create.error)}</Alert> : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Link to={SCHOOL_AREA_ROUTES.EXAMS} className={cancelClassName}>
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
