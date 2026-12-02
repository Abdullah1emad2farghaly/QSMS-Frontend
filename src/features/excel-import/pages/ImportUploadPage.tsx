import {
  CircleCheck,
  FileSpreadsheet,
  FileUp,
  Languages,
  ShieldCheck,
  Timer,
  Upload,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useId, useRef, useState, type DragEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { PageContainer, PageHeader } from '@/components/shared';
import { Alert, Button } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { cn } from '@/lib/utils/cn';
import { formatNumber } from '@/lib/utils/format-number';
import { toast } from '@/stores/toast.store';

import { ImportSteps } from '../components/ImportSteps';
import { IMPORT_ROUTES } from '../constants/routes';
import { useDownloadTemplate, useUploadWorkbook } from '../hooks/useExcelImport';
import { MAX_DATA_ROWS, type TemplateLanguage } from '../types/excel-import.types';
import { workbookProblem, type WorkbookProblem } from '../utils/workbook';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function formatSize(bytes: number, language: string) {
  const megabytes = bytes / (1024 * 1024);
  return megabytes >= 1
    ? new Intl.NumberFormat(language, {
        style: 'unit',
        unit: 'megabyte',
        maximumFractionDigits: 1,
      }).format(megabytes)
    : new Intl.NumberFormat(language, {
        style: 'unit',
        unit: 'kilobyte',
        maximumFractionDigits: 0,
      }).format(Math.max(1, bytes / 1024));
}

/** `GET /excel-imports/template` in either language (both are recognized by the importer). */
function TemplateStep() {
  const { t } = useTranslation('excelImport');
  const download = useDownloadTemplate();
  const running = download.isPending ? download.variables : null;
  const run = (language: TemplateLanguage) => {
    if (download.isPending) return;
    download.mutate(language, {
      onError: (error) => toast.danger(t('template.failed'), getErrorMessage(error)),
    });
  };
  return (
    <section
      aria-labelledby="import-template"
      className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"
        >
          <FileSpreadsheet className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 id="import-template" className="font-semibold">
            {t('template.title')}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">{t('template.description')}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {(['ar', 'en'] as const).map((language) => (
          <Button
            key={language}
            variant="secondary"
            loading={running === language}
            disabled={download.isPending && running !== language}
            onClick={() => run(language)}
          >
            {running === language ? null : <Languages aria-hidden className="size-4" />}
            {t(`template.${language}`)}
          </Button>
        ))}
      </div>
    </section>
  );
}

/** One .xlsx, chosen or dropped, checked for type and size, then sent for its preview. */
function UploadStep() {
  const { t, i18n } = useTranslation('excelImport');
  const language = i18n.resolvedLanguage ?? i18n.language;
  const navigate = useNavigate();
  const inputId = useId();
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadWorkbook();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<WorkbookProblem | 'many' | null>(null);
  const [dragging, setDragging] = useState(false);

  const choose = (files: FileList | null) => {
    upload.reset();
    if (!files || files.length === 0) return;
    if (files.length > 1) {
      setFile(null);
      setProblem('many');
      return;
    }
    const [next] = files;
    if (!next) return;
    setFile(next);
    setProblem(workbookProblem(next));
  };

  const clear = () => {
    setFile(null);
    setProblem(null);
    upload.reset();
    if (input.current) input.current.value = '';
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!upload.isPending) choose(event.dataTransfer.files);
  };

  const submit = () => {
    if (!file || problem !== null || upload.isPending) return;
    upload.mutate(file, {
      onSuccess: (preview) => void navigate(IMPORT_ROUTES.preview(preview.id)),
    });
  };

  return (
    <section
      aria-labelledby="import-upload"
      className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary"
        >
          <FileUp className="size-5" />
        </span>
        <div className="min-w-0 space-y-1">
          <h2 id="import-upload" className="font-semibold">
            {t('upload.title')}
          </h2>
          <p className="text-sm text-pretty text-muted-foreground">{t('upload.description')}</p>
        </div>
      </div>

      <label
        htmlFor={inputId}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-ring motion-reduce:transition-none',
          dragging
            ? 'border-primary bg-primary-soft/60'
            : 'border-border bg-muted/30 hover:border-primary/50',
        )}
      >
        <Upload aria-hidden className="size-7 text-primary" />
        <span className="font-medium">{t('upload.choose')}</span>
        <span id={hintId} className="text-sm text-muted-foreground">
          {t('upload.limits', { rows: formatNumber(MAX_DATA_ROWS, language) })}
        </span>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept={`.xlsx,${XLSX_TYPE}`}
          aria-describedby={hintId}
          className="sr-only"
          disabled={upload.isPending}
          onChange={(event) => choose(event.target.files)}
        />
      </label>

      {file ? (
        <div className="flex items-center gap-3 rounded-xl border border-border px-4 py-3">
          <FileSpreadsheet aria-hidden className="size-5 shrink-0 text-success" />
          <div className="min-w-0 flex-1">
            <p className="font-medium break-all">{file.name}</p>
            <p className="text-xs text-muted-foreground">{formatSize(file.size, language)}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={upload.isPending}
            onClick={clear}
            aria-label={t('upload.remove', { name: file.name })}
          >
            <X aria-hidden className="size-4" />
          </Button>
        </div>
      ) : null}

      {problem ? <Alert tone="danger">{t(`upload.problems.${problem}`)}</Alert> : null}
      {upload.isError ? (
        <Alert tone="danger" title={t('upload.failed')}>
          {getErrorMessage(upload.error)}
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={submit} loading={upload.isPending} disabled={!file || problem !== null}>
          {upload.isPending ? null : <FileUp aria-hidden className="size-4" />}
          {t('upload.submit')}
        </Button>
        {upload.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            {t('upload.checking')}
          </p>
        ) : null}
      </div>
    </section>
  );
}

const RULES = [
  { key: 'nothingWritten', icon: ShieldCheck },
  { key: 'allOrNothing', icon: CircleCheck },
  { key: 'kept', icon: Timer },
  { key: 'school', icon: FileSpreadsheet },
] as const satisfies readonly { key: string; icon: LucideIcon }[];

/**
 * Excel import, steps 1 and 2: download the template, then upload ONE .xlsx
 * (`POST /excel-imports/previews` into the ACTIVE school). The answer is a
 * preview; nothing is written until it is confirmed on the next page.
 */
export default function ImportUploadPage() {
  const { t } = useTranslation('excelImport');
  return (
    <PageContainer>
      <PageHeader title={t('title')} description={t('description')} />
      <ImportSteps current="upload" />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <TemplateStep />
          <UploadStep />
        </div>
        <aside
          aria-labelledby="import-rules"
          className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-card"
        >
          <h2 id="import-rules" className="font-semibold">
            {t('rules.title')}
          </h2>
          <ul className="space-y-3">
            {RULES.map(({ key, icon: Icon }) => (
              <li key={key} className="flex gap-3 text-sm">
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" />
                <span className="text-pretty">{t(`rules.${key}`)}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </PageContainer>
  );
}
