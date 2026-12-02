import { BookOpenText, Plus, UserMinus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { Alert, Button, ConfirmDialog, Dialog, FormField } from '@/components/ui';
import { TeacherPicker, useSchoolTeachers } from '@/features/teachers';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';
import { initialsOf } from '@/lib/utils/initials';
import { toast } from '@/stores/toast.store';

import { useExaminers } from '../hooks/useExams';
import type { Exam } from '../types/exam.types';
import { examActions } from '../utils/exam-display';

/**
 * The exam's CURRENT examiners (Teachers of the exam's school). They can be
 * added or removed until the exam is ENDED, also after it STARTED; a removed
 * examiner's recorded results stay.
 */
export function ExaminersPanel({ exam, language }: { exam: Exam; language: string }) {
  const { t } = useTranslation('exams');
  const teachers = useSchoolTeachers();
  const { add, remove } = useExaminers(exam.id);
  const [adding, setAdding] = useState(false);
  const [teacherId, setTeacherId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const editable = examActions(exam).examiners;

  const nameOf = (id: string) =>
    teachers.data?.find((teacher) => teacher.id === id)?.name ?? t('examiners.notListed');
  const assignedIds = exam.examiners.map((examiner) => examiner.teacherId);

  function closeAdd(next: boolean) {
    if (add.isPending) return;
    if (!next) {
      setTeacherId(null);
      add.reset();
    }
    setAdding(next);
  }

  return (
    <section
      aria-labelledby="exam-examiners"
      className="rounded-2xl border border-border bg-surface shadow-card"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0 space-y-1">
          <h2 id="exam-examiners" className="font-semibold">
            {t('examiners.title')}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">
            {t(editable ? 'examiners.description' : 'examiners.locked')}
          </p>
        </div>
        {editable ? (
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus aria-hidden className="size-4" />
            {t('examiners.add')}
          </Button>
        ) : null}
      </div>

      {exam.examiners.length === 0 ? (
        <EmptyState
          icon={BookOpenText}
          className="py-10"
          title={t('examiners.emptyTitle')}
          description={t('examiners.emptyDescription')}
        />
      ) : (
        <ul className="divide-y divide-border">
          {exam.examiners.map((examiner) => {
            const name = nameOf(examiner.teacherId);
            return (
              <li key={examiner.teacherId} className="flex items-center gap-3 px-5 py-3.5">
                <span
                  aria-hidden
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary"
                >
                  {initialsOf(name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{name}</p>
                  <p className="text-xs text-muted-foreground">
                    {t('examiners.since', { date: formatDateTime(examiner.assignedAt, language) })}
                  </p>
                </div>
                {editable ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('examiners.removeLabel', { name })}
                    onClick={() => {
                      remove.reset();
                      setRemoving({ id: examiner.teacherId, name });
                    }}
                  >
                    <UserMinus aria-hidden className="size-4" />
                    <span className="hidden sm:inline">{t('examiners.remove')}</span>
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <Dialog
        open={adding}
        onOpenChange={closeAdd}
        title={t('examiners.addTitle')}
        description={t('examiners.addDescription')}
        footer={
          <>
            <Button variant="secondary" disabled={add.isPending} onClick={() => closeAdd(false)}>
              {t('actions.cancel', { ns: 'common' })}
            </Button>
            <Button
              loading={add.isPending}
              disabled={teacherId === null}
              onClick={() => {
                if (teacherId === null) return;
                add.mutate(teacherId, {
                  onSuccess: () => {
                    toast.success(t('examiners.added', { name: nameOf(teacherId) }));
                    closeAdd(false);
                  },
                });
              }}
            >
              {t('examiners.add')}
            </Button>
          </>
        }
      >
        <div className="space-y-4 pb-2">
          <FormField label={t('examiners.teacher')} required>
            {(control) => (
              <TeacherPicker
                {...control}
                value={teacherId}
                onChange={(id) => {
                  setTeacherId(id);
                  add.reset();
                }}
                excludeIds={assignedIds}
              />
            )}
          </FormField>
          {add.isError ? <Alert tone="danger">{getErrorMessage(add.error)}</Alert> : null}
        </div>
      </Dialog>

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open && !remove.isPending) setRemoving(null);
        }}
        title={t('examiners.removeTitle', { name: removing?.name ?? '' })}
        description={t('examiners.removeDescription')}
        confirmLabel={t('examiners.remove')}
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => {
          if (!removing) return;
          remove.mutate(removing.id, {
            onSuccess: () => {
              toast.success(t('examiners.removed', { name: removing.name }));
              setRemoving(null);
            },
          });
        }}
      >
        {remove.isError ? <Alert tone="danger">{getErrorMessage(remove.error)}</Alert> : null}
      </ConfirmDialog>
    </section>
  );
}
