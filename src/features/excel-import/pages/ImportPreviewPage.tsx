import type { ColumnDef } from '@tanstack/react-table';
import { Ban, FileUp, Import, RotateCw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';

import { EmptyState } from '@/components/feedback';
import { PageContainer, PageHeader, UnavailableRecord } from '@/components/shared';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  Pagination,
  Skeleton,
  type DataTableColumnMeta,
} from '@/components/ui';
import { SCHOOL_AREA_ROUTES, useActiveSchoolId } from '@/features/schools';
import { getErrorMessage } from '@/lib/api';
import { hasErrorCode } from '@/lib/axios';
import { formatDateTime } from '@/lib/utils/format-date';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { DecisionBadge, PreviewStatusBadge, RowStatusBadge } from '../components/ImportLabels';
import { ImportSteps } from '../components/ImportSteps';
import {
  FindingsList,
  ImportPlan,
  ImportResultCounts,
  RowHealth,
} from '../components/PreviewParts';
import { IMPORT_ROUTES } from '../constants/routes';
import { useCancelImport, useConfirmImport, useImportPreview } from '../hooks/useExcelImport';
import {
  PREVIEW_ROWS_PAGE_SIZE,
  type ImportPreview,
  type ImportRow,
} from '../types/excel-import.types';

const ROW_NUMBER_COLUMN: DataTableColumnMeta = { className: 'tabular-nums whitespace-nowrap' };

const linkClass =
  'inline-flex items-center gap-1.5 rounded-sm text-sm font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none';

/** A person or group of a row: name, the API's decision, and what else the row says. */
function Party({
  name,
  decision,
  lines,
}: {
  name: string;
  decision: ImportRow['student']['decision'];
  lines: (string | null)[];
}) {
  return (
    <div className="min-w-0 space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium break-words">{name}</span>
        <DecisionBadge decision={decision} />
      </div>
      {lines
        .filter((line): line is string => Boolean(line))
        .map((line) => (
          <p key={line} className="text-xs break-words text-muted-foreground">
            <bdi>{line}</bdi>
          </p>
        ))}
    </div>
  );
}

function useRowColumns() {
  const { t, i18n } = useTranslation('excelImport');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const modeLabel = useCallback(
    (row: ImportRow) => {
      const { learningMode, progression } = row.group;
      return [
        learningMode === 'GROUP' || learningMode === 'INDIVIDUAL'
          ? t(`learningMode.${learningMode}.label`, { ns: 'groups' })
          : learningMode,
        progression === 'FORWARD' || progression === 'BACKWARD'
          ? t(`progression.${progression}.label`, { ns: 'groups' })
          : progression,
      ]
        .filter(Boolean)
        .join(' · ');
    },
    [t],
  );
  return useMemo<ColumnDef<ImportRow, unknown>[]>(
    () => [
      {
        id: 'row',
        header: t('rows.row'),
        meta: ROW_NUMBER_COLUMN,
        cell: ({ row }) => formatNumber(row.original.rowNumber, language),
      },
      {
        id: 'status',
        header: t('rows.status'),
        cell: ({ row }) => (
          <div className="space-y-1">
            <RowStatusBadge status={row.original.status} />
            {row.original.issues.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {t('rows.findings', {
                  count: row.original.issues.length,
                  formatted: formatNumber(row.original.issues.length, language),
                })}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'student',
        header: t('rows.student'),
        cell: ({ row }) => (
          <Party
            name={row.original.student.name}
            decision={row.original.student.decision}
            lines={[
              row.original.student.nationalId,
              row.original.student.gender ? t(`gender.${row.original.student.gender}`) : null,
            ]}
          />
        ),
      },
      {
        id: 'parent',
        header: t('rows.parent'),
        cell: ({ row }) => (
          <Party
            name={row.original.parent.name}
            decision={row.original.parent.decision}
            lines={[row.original.parent.phone, row.original.parent.address]}
          />
        ),
      },
      {
        id: 'teacher',
        header: t('rows.teacher'),
        cell: ({ row }) => (
          <Party
            name={row.original.teacher.name}
            decision={row.original.teacher.decision}
            lines={[row.original.teacher.phone]}
          />
        ),
      },
      {
        id: 'group',
        header: t('rows.group'),
        cell: ({ row }) => (
          <Party
            name={row.original.group.name}
            decision={row.original.group.decision}
            lines={[
              modeLabel(row.original) || null,
              language.startsWith('ar')
                ? row.original.group.schedule.display.ar
                : row.original.group.schedule.display.en,
            ]}
          />
        ),
      },
    ],
    [t, language, modeLabel],
  );
}

/** Confirm (all or nothing) and cancel, each after a dialog that says what happens. */
function PreviewActions({ preview }: { preview: ImportPreview }) {
  const { t, i18n } = useTranslation('excelImport');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const confirm = useConfirmImport();
  const cancel = useCancelImport();
  const [open, setOpen] = useState<'confirm' | 'cancel' | null>(null);
  if (preview.status !== 'PENDING') return null;
  const rows = formatNumber(preview.summary.totalRows, language);

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => setOpen('cancel')}>
        <Ban aria-hidden className="size-4" />
        {t('cancel.open')}
      </Button>
      {preview.canConfirm ? (
        <Button onClick={() => setOpen('confirm')}>
          <Import aria-hidden className="size-4" />
          {t('confirm.open')}
        </Button>
      ) : null}
      <ConfirmDialog
        open={open === 'confirm'}
        onOpenChange={(next) => {
          if (confirm.isPending) return;
          if (!next) confirm.reset();
          setOpen(next ? 'confirm' : null);
        }}
        title={t('confirm.title', { count: preview.summary.totalRows, formatted: rows })}
        description={t('confirm.description')}
        confirmLabel={t('confirm.confirm')}
        loading={confirm.isPending}
        onConfirm={() =>
          confirm.mutate(preview.id, {
            onSuccess: () => {
              toast.success(t('confirm.done'));
              setOpen(null);
            },
          })
        }
      >
        {confirm.isError ? <Alert tone="danger">{getErrorMessage(confirm.error)}</Alert> : null}
      </ConfirmDialog>
      <ConfirmDialog
        open={open === 'cancel'}
        onOpenChange={(next) => {
          if (cancel.isPending) return;
          if (!next) cancel.reset();
          setOpen(next ? 'cancel' : null);
        }}
        title={t('cancel.title')}
        description={t('cancel.description')}
        confirmLabel={t('cancel.confirm')}
        tone="danger"
        loading={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(preview.id, {
            onSuccess: () => {
              toast.info(t('cancel.done'));
              setOpen(null);
            },
          })
        }
      >
        {cancel.isError ? <Alert tone="danger">{getErrorMessage(cancel.error)}</Alert> : null}
      </ConfirmDialog>
    </div>
  );
}

/** The state of the preview, in one sentence, with what can be done next. */
function StatusBanner({ preview }: { preview: ImportPreview }) {
  const { t, i18n } = useTranslation('excelImport');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const uploadAgain = (
    <Link to={IMPORT_ROUTES.UPLOAD} className={linkClass}>
      <FileUp aria-hidden className="size-4" />
      {t('actions.uploadAnother')}
    </Link>
  );
  switch (preview.status) {
    case 'CONFIRMED':
      return (
        <div className="space-y-4">
          <Alert tone="success" title={t('banner.confirmedTitle')}>
            {t('banner.confirmed')}
          </Alert>
          {preview.result ? <ImportResultCounts result={preview.result} /> : null}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link to={SCHOOL_AREA_ROUTES.STUDENTS} className={linkClass}>
              {t('actions.openStudents')}
            </Link>
            <Link to={SCHOOL_AREA_ROUTES.GROUPS} className={linkClass}>
              {t('actions.openGroups')}
            </Link>
            {uploadAgain}
          </div>
        </div>
      );
    case 'CANCELLED':
      return (
        <Alert tone="info" title={t('banner.cancelledTitle')} action={uploadAgain}>
          {t('banner.cancelled')}
        </Alert>
      );
    case 'EXPIRED':
      return (
        <Alert tone="warning" title={t('banner.expiredTitle')} action={uploadAgain}>
          {t('banner.expired')}
        </Alert>
      );
    case 'PENDING':
      return preview.canConfirm ? (
        <Alert tone="info" title={t('banner.readyTitle')}>
          {t('banner.ready', { time: formatDateTime(preview.expiresAt, language) })}
        </Alert>
      ) : (
        <Alert
          tone="danger"
          title={t('banner.blockedTitle', {
            count: preview.blocking,
            formatted: formatNumber(preview.blocking, language),
          })}
          action={uploadAgain}
        >
          {t('banner.blocked', { time: formatDateTime(preview.expiresAt, language) })}
        </Alert>
      );
  }
}

/**
 * Excel import, step 3: the preview of one upload (`GET
 * /excel-imports/previews/{id}`, rows paged by the API), then confirm or
 * cancel. Only what the API answered is shown: nothing is called imported
 * until the preview comes back CONFIRMED with its `result`.
 */
export default function ImportPreviewPage() {
  const { t, i18n } = useTranslation('excelImport');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const { previewId = '' } = useParams();
  const schoolId = useActiveSchoolId();
  const [searchParams, setSearchParams] = useSearchParams();
  const parsed = Number.parseInt(searchParams.get('page') ?? '', 10);
  const page = Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
  const preview = useImportPreview(previewId, page);
  const columns = useRowColumns();

  const setPage = (next: number) =>
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        if (next > 1) params.set('page', String(next));
        else params.delete('page');
        return params;
      },
      { replace: true },
    );

  const unavailable = (
    <UnavailableRecord
      title={t('unavailable.title')}
      description={t('unavailable.description')}
      backTo={IMPORT_ROUTES.UPLOAD}
      backLabel={t('actions.uploadAnother')}
    />
  );

  if (
    schoolId === null ||
    hasErrorCode(
      preview.error,
      'EXCEL_IMPORT_PREVIEW_NOT_FOUND',
      'ACCESS_DENIED',
      'VALIDATION_FAILED',
    )
  )
    return unavailable;

  const data = preview.data;
  // A preview of another school (e.g. after switching) is never shown here.
  if (data && data.schoolId !== schoolId) return unavailable;

  if (!data) {
    return (
      <PageContainer>
        <PageHeader title={t('title')} />
        <ImportSteps current="review" />
        {hasErrorCode(preview.error, 'EXCEL_IMPORT_PREVIEW_EXPIRED') ? (
          <Alert
            tone="warning"
            title={t('banner.expiredTitle')}
            action={
              <Link to={IMPORT_ROUTES.UPLOAD} className={linkClass}>
                <FileUp aria-hidden className="size-4" />
                {t('actions.uploadAnother')}
              </Link>
            }
          >
            {t('banner.expired')}
          </Alert>
        ) : preview.isError ? (
          <Alert
            tone="danger"
            title={t('error')}
            action={
              <Button
                variant="secondary"
                size="sm"
                loading={preview.isFetching}
                onClick={() => void preview.refetch()}
              >
                {preview.isFetching ? null : <RotateCw aria-hidden className="size-3.5" />}
                {t('actions.retry', { ns: 'common' })}
              </Button>
            }
          >
            {getErrorMessage(preview.error)}
          </Alert>
        ) : (
          <div role="status" className="space-y-4">
            <span className="sr-only">{t('loading')}</span>
            <Skeleton className="h-16 rounded-2xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        )}
      </PageContainer>
    );
  }

  const pending = data.status === 'PENDING';
  const totalPages = Math.max(1, Math.ceil(data.rows.total / PREVIEW_ROWS_PAGE_SIZE));

  return (
    <PageContainer>
      <PageHeader
        title={data.fileName}
        meta={<PreviewStatusBadge status={data.status} />}
        description={t('header.uploaded', { time: formatDateTime(data.createdAt, language) })}
        actions={<PreviewActions preview={data} />}
      />
      <ImportSteps current="review" />
      <div className="space-y-6" aria-busy={preview.isPlaceholderData || undefined}>
        <StatusBanner preview={data} />
        {pending ? (
          <>
            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
              <RowHealth summary={data.summary} />
              <ImportPlan summary={data.summary} />
            </div>
            <FindingsList issues={data.issues} summary={data.summary} />
            <section aria-labelledby="preview-rows" className="space-y-4">
              <div className="space-y-1">
                <h2 id="preview-rows" className="font-semibold">
                  {t('rows.title')}
                </h2>
                <p className="text-sm text-muted-foreground">{t('rows.description')}</p>
              </div>
              <DataTable
                columns={columns}
                data={data.rows.items}
                getRowId={(row) => String(row.rowNumber)}
                caption={t('rows.title')}
                className={preview.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}
                empty={<EmptyState icon={FileUp} title={t('rows.empty')} />}
              />
              <Pagination
                page={page}
                totalPages={totalPages}
                total={data.rows.total}
                disabled={preview.isFetching}
                onPageChange={setPage}
              />
            </section>
          </>
        ) : null}
      </div>
    </PageContainer>
  );
}
