import type { ColumnDef } from '@tanstack/react-table';
import { Inbox } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { EmptyState } from '@/components/feedback';
import { DataTable, Pagination, type DataTableColumnMeta } from '@/components/ui';
import type { PaginationMeta } from '@/lib/api';
import { formatNumber } from '@/lib/utils/format-number';

/** Column classes for counts. */
export const NUMBER_COLUMN: DataTableColumnMeta = {
  className: 'text-end tabular-nums whitespace-nowrap',
};

/** A count from the API, in the UI language's digits. */
export function Count({ value }: { value: number }) {
  const { i18n } = useTranslation();
  return <>{formatNumber(value, i18n.resolvedLanguage ?? i18n.language)}</>;
}

export interface ReportPaging {
  meta: PaginationMeta;
  page: number;
  onPageChange: (page: number) => void;
  disabled: boolean;
}

interface ReportTableProps<TRow> {
  caption: string;
  columns: ColumnDef<TRow, unknown>[];
  rows: readonly TRow[];
  getRowId: (row: TRow) => string;
  /** Rows that open another page (the whole row or card is clickable). */
  getRowHref?: (row: TRow) => string;
  /** The answer is being replaced (another page or filter): the rows dim. */
  busy?: boolean;
  emptyTitle: string;
  emptyDescription?: string;
  /** For the paginated reports only (from the API's `meta`). */
  paging?: ReportPaging;
}

/** A report's rows: phones and tablets get cards (see DataTable), pages come from the API. */
export function ReportTable<TRow>({
  caption,
  columns,
  rows,
  getRowId,
  getRowHref,
  busy,
  emptyTitle,
  emptyDescription,
  paging,
}: ReportTableProps<TRow>) {
  return (
    <div className="space-y-4">
      <DataTable
        columns={columns}
        data={rows}
        getRowId={getRowId}
        {...(getRowHref ? { getRowHref } : {})}
        caption={caption}
        className={busy ? 'opacity-60 transition-opacity' : undefined}
        empty={<EmptyState icon={Inbox} title={emptyTitle} description={emptyDescription} />}
      />
      {paging ? (
        <Pagination
          page={paging.page}
          totalPages={paging.meta.totalPages}
          total={paging.meta.total}
          disabled={paging.disabled}
          onPageChange={paging.onPageChange}
        />
      ) : null}
    </div>
  );
}
