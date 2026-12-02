import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';

interface PaginationProps {
  /** 1-based current page, as in the API's `meta.page`. */
  page: number;
  totalPages: number;
  /** Total items (`meta.total`), shown as context. */
  total?: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  className?: string;
}

const buttonClassName =
  'inline-flex h-9 items-center gap-1 rounded-lg border border-input bg-surface px-3 text-sm font-medium transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

/**
 * Previous / next pagination matching the API's page-based lists.
 * Arrows point in the reading direction (they flip in RTL).
 */
export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
  disabled = false,
  className,
}: PaginationProps) {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={t('pagination.label')}
      className={cn('flex flex-wrap items-center justify-between gap-3', className)}
    >
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t('pagination.position', { page, totalPages })}
        {total !== undefined ? (
          <span className="hidden sm:inline"> {t('pagination.total', { count: total })}</span>
        ) : null}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className={buttonClassName}
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
        >
          <ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t('pagination.previous')}
        </button>
        <button
          type="button"
          className={buttonClassName}
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
        >
          {t('pagination.next')}
          <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
        </button>
      </div>
    </nav>
  );
}
