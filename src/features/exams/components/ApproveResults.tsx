import { BadgeCheck, Hourglass, Send, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Alert, Button, ConfirmDialog, StatusBadge } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { useApproveExamResults } from '../hooks/useExams';
import type { Exam } from '../types/exam.types';
import { resultsApproval } from '../utils/exam-display';

/** "Approve results", confirmed with what it does; offered only while the API allows it. */
export function ApproveResultsButton({ exam, size = 'md' }: { exam: Exam; size?: 'sm' | 'md' }) {
  const { t } = useTranslation('exams');
  const approve = useApproveExamResults(exam.id);
  const [open, setOpen] = useState(false);
  if (resultsApproval(exam) !== 'ready') return null;

  return (
    <>
      <Button
        size={size}
        onClick={() => {
          approve.reset();
          setOpen(true);
        }}
      >
        <ShieldCheck aria-hidden className="size-4" />
        {t('approval.open')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={(next) => {
          if (!approve.isPending) setOpen(next);
        }}
        title={t('approval.title')}
        description={t('approval.description')}
        confirmLabel={t('approval.confirm')}
        loading={approve.isPending}
        onConfirm={() =>
          approve.mutate(undefined, {
            onSuccess: () => {
              setOpen(false);
              toast.success(t('approval.done'));
            },
          })
        }
      >
        {approve.isError ? <Alert tone="danger">{getErrorMessage(approve.error)}</Alert> : null}
      </ConfirmDialog>
    </>
  );
}

/** A small badge for the exam's header: results approved, or waiting for approval. */
export function ResultsApprovalBadge({ exam }: { exam: Exam }) {
  const { t } = useTranslation('exams');
  const state = resultsApproval(exam);
  if (state === 'approved')
    return <StatusBadge tone="success" label={t('approval.badge.approved')} />;
  if (state === 'ready') return <StatusBadge tone="warning" label={t('approval.badge.ready')} />;
  return null;
}

/**
 * At the top of the results: where the approval stands. Before it, Parents
 * know only that their child was examined; approving tells each Parent their
 * child's final total (or the absence). Results never change either way.
 */
export function ResultsApprovalCard({
  exam,
  recorded,
  absent,
  language,
}: {
  exam: Exam;
  recorded: number;
  absent: number;
  language: string;
}) {
  const { t } = useTranslation('exams');
  const state = resultsApproval(exam);

  if (state === 'approved' && exam.resultsApprovedAt !== null) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-success/30 bg-success-soft px-5 py-4">
        <BadgeCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold">{t('approval.approvedTitle')}</p>
          <p className="text-sm text-pretty text-foreground/80">
            {t('approval.approvedBody', {
              date: formatDateTime(exam.resultsApprovedAt, language),
            })}
          </p>
        </div>
      </div>
    );
  }

  if (state === 'recording') {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-border bg-muted/50 px-5 py-4">
        <Hourglass aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div className="min-w-0 space-y-0.5">
          <p className="font-semibold">{t('approval.recordingTitle')}</p>
          <p className="text-sm text-pretty text-muted-foreground">{t('approval.recordingBody')}</p>
        </div>
      </div>
    );
  }

  if (state !== 'ready') return null;

  return (
    <section
      aria-labelledby="exam-approval"
      className="overflow-hidden rounded-2xl border border-warning/40 bg-surface shadow-card"
    >
      <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center">
        <span
          aria-hidden
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning"
        >
          <Send className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <h2 id="exam-approval" className="font-semibold">
            {t('approval.readyTitle')}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">{t('approval.readyBody')}</p>
          <p className="text-sm font-medium tabular-nums">
            {t('approval.counts', {
              recorded: formatNumber(recorded, language),
              absent: formatNumber(absent, language),
            })}
          </p>
        </div>
        <ApproveResultsButton exam={exam} />
      </div>
    </section>
  );
}
