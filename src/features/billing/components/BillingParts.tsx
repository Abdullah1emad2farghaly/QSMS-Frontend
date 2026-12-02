import { CalendarRange, RotateCw, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { Alert, Button, Skeleton } from '@/components/ui';
import { SCHOOL_AREA_ROUTES } from '@/features/schools';
import { useStudent } from '@/features/students';
import { getErrorMessage } from '@/lib/api';

import type { BillingMonth } from '../types/billing.types';
import { MonthStepper } from './MonthStepper';

/**
 * A student named from `GET /students/{id}` (payments carry the id only). The
 * name links to the student; while unknown it says so, never inventing one.
 */
export function StudentName({ studentId, link = true }: { studentId: string; link?: boolean }) {
  const { t } = useTranslation('billing');
  const student = useStudent(studentId);
  if (student.data) {
    return link ? (
      <Link
        to={SCHOOL_AREA_ROUTES.student(studentId)}
        className="font-medium break-words hover:text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {student.data.fullName}
      </Link>
    ) : (
      <>{student.data.fullName}</>
    );
  }
  if (student.isError)
    return <span className="text-muted-foreground">{t('student.unavailable')}</span>;
  return (
    <span role="status">
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="inline-block h-4 w-32 align-middle" />
    </span>
  );
}

/** The name text only (for dialog titles), or a neutral word while unknown. */
export function useStudentLabel(studentId: string): string {
  const { t } = useTranslation('billing');
  const student = useStudent(studentId);
  return student.data?.fullName ?? t('student.thisStudent');
}

export function LoadError({
  title,
  error,
  retrying,
  onRetry,
}: {
  title: string;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation('billing');
  return (
    <Alert
      tone="danger"
      title={title}
      action={
        <Button variant="secondary" size="sm" loading={retrying} onClick={onRetry}>
          {retrying ? null : <RotateCw aria-hidden className="size-3.5" />}
          {t('actions.retry', { ns: 'common' })}
        </Button>
      }
    >
      {getErrorMessage(error)}
    </Alert>
  );
}

/** "Any month", or one month chosen with the stepper (never after `max`). */
export function MonthFilter({
  value,
  onChange,
  max,
  language,
}: {
  value: BillingMonth | null;
  onChange: (month: BillingMonth | null) => void;
  max: BillingMonth;
  language: string;
}) {
  const { t } = useTranslation('billing');
  if (value === null) {
    return (
      <Button
        variant="secondary"
        className="w-full justify-start sm:w-auto"
        onClick={() => onChange(max)}
      >
        <CalendarRange aria-hidden className="size-4" />
        {t('month.any')}
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <MonthStepper value={value} onChange={onChange} max={max} language={language} />
      <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
        <X aria-hidden className="size-3.5" />
        {t('month.clear')}
      </Button>
    </div>
  );
}

/** A labelled group of filter controls that are not a single field. */
export function FilterGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      {children}
    </fieldset>
  );
}
