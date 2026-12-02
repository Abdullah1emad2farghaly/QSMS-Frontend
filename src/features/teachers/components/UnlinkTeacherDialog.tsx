import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { Alert, ConfirmDialog } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useTeacherGroups, useUnlinkTeacher } from '../hooks/useTeachers';
import type { Teacher } from '../types/teacher.types';

interface UnlinkTeacherDialogProps {
  teacher: Teacher;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * `DELETE /teachers/{id}/schools/{schoolId}` for the active school, after
 * confirmation. The API refuses while the Teacher has groups here
 * (`TEACHER_HAS_GROUPS_IN_SCHOOL`); the account and other schools are untouched.
 */
export function UnlinkTeacherDialog({ teacher, open, onOpenChange }: UnlinkTeacherDialogProps) {
  const { t, i18n } = useTranslation('teachers');
  const navigate = useNavigate();
  const unlink = useUnlinkTeacher(teacher.id);
  // Already loaded by the page's groups section: no extra request.
  const groups = useTeacherGroups(teacher.id, { enabled: open });
  const activeGroups = groups.data?.filter((group) => group.status === 'ACTIVE').length ?? 0;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) unlink.reset();
        onOpenChange(next);
      }}
      title={t('unlink.title', { name: teacher.name })}
      description={t('unlink.description')}
      confirmLabel={t('unlink.confirm')}
      tone="danger"
      loading={unlink.isPending}
      onConfirm={() =>
        unlink.mutate(undefined, {
          onSuccess: () => {
            onOpenChange(false);
            toast.success(t('unlink.done', { name: teacher.name }));
            void navigate(SCHOOL_AREA_ROUTES.TEACHERS, { replace: true });
          },
        })
      }
    >
      {activeGroups > 0 && !unlink.isError ? (
        <Alert tone="warning">
          {t('unlink.hasGroups', {
            count: activeGroups,
            formatted: formatNumber(activeGroups, i18n.resolvedLanguage ?? i18n.language),
          })}
        </Alert>
      ) : null}
      {unlink.isError ? <Alert tone="danger">{getErrorMessage(unlink.error)}</Alert> : null}
    </ConfirmDialog>
  );
}
