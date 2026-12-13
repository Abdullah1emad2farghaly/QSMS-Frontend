import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type Header,
} from '@tanstack/react-table';
import type { MouseEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router';

import { COMPACT_LAYOUT_QUERY, useMediaQuery } from '@/hooks/useMediaQuery';
import { cn } from '@/lib/utils/cn';

import { Skeleton } from './Skeleton';

export interface DataTableColumnMeta {
  /** Extra classes for the header and body cells of the column (and its value in the card layout). */
  className?: string;
}

interface DataTableProps<TRow> {
  columns: ColumnDef<TRow, unknown>[];
  data: readonly TRow[];
  /** Stable id per row (API ids), so React keys survive refetches. */
  getRowId: (row: TRow) => string;
  /** Accessible name of the table (or of the card list), visually hidden. */
  caption: string;
  loading?: boolean;
  /** Rows of skeleton while loading. */
  loadingRows?: number;
  /** Shown instead of the body when there are no rows (and not loading). */
  empty?: ReactNode;
  className?: string;
  /**
   * Makes the whole row (or card) open this address on click. The row must
   * still contain a real link to it: that link is what keyboard and screen
   * reader users follow, the row click is a pointer shortcut.
   */
  getRowHref?: (row: TRow) => string;
}

const INTERACTIVE = 'a, button, input, select, textarea, label, [role="button"], [role="link"]';

/**
 * Click handlers for a clickable row: a plain click navigates; Ctrl/⌘ or the
 * middle button opens a new tab, like a link. Clicks on the row's own
 * controls, or that end a text selection, are left alone.
 */
function useRowLink() {
  const navigate = useNavigate();
  const shouldIgnore = (event: MouseEvent<HTMLElement>) =>
    event.defaultPrevented ||
    (event.target as Element).closest(INTERACTIVE) !== null ||
    (window.getSelection()?.toString() ?? '') !== '';

  return (href: string | undefined) =>
    href === undefined
      ? {}
      : {
          onClick: (event: MouseEvent<HTMLElement>) => {
            if (shouldIgnore(event)) return;
            if (event.metaKey || event.ctrlKey) window.open(href, '_blank', 'noopener');
            else void navigate(href);
          },
          onAuxClick: (event: MouseEvent<HTMLElement>) => {
            if (event.button !== 1 || shouldIgnore(event)) return;
            window.open(href, '_blank', 'noopener');
          },
        };
}

const metaClass = (meta: unknown) => (meta as DataTableColumnMeta | undefined)?.className;

/**
 * Presentational table on TanStack Table. Paging, sorting and filtering are
 * done by the API (page-based lists), so the table renders exactly the rows it
 * is given; pair it with <Pagination>.
 *
 * Phones and tablets never scroll sideways: below `lg` every row becomes a
 * card, the FIRST column as its title and the other columns as labelled values.
 */
export function DataTable<TRow>({
  columns,
  data,
  getRowId,
  caption,
  loading = false,
  loadingRows = 5,
  empty,
  className,
  getRowHref,
}: DataTableProps<TRow>) {
  const compact = useMediaQuery(COMPACT_LAYOUT_QUERY);
  const rowLink = useRowLink();
  const clickable = getRowHref !== undefined;
  const table = useReactTable({
    data: data as TRow[],
    columns,
    getRowId: (row) => getRowId(row),
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
  });

  const headerGroups = table.getHeaderGroups();
  const rows = table.getRowModel().rows;
  const columnCount = table.getVisibleLeafColumns().length;
  const showEmpty = !loading && rows.length === 0 && empty;

  if (compact) {
    const headers = new Map<string, Header<TRow, unknown>>(
      table.getLeafHeaders().map((header) => [header.column.id, header]),
    );
    const headerOf = (columnId: string) => {
      const header = headers.get(columnId);
      return header && !header.isPlaceholder
        ? flexRender(header.column.columnDef.header, header.getContext())
        : null;
    };

    return (
      <div className={cn('rounded-2xl border border-border bg-surface', className)}>
        <ul
          aria-label={caption}
          aria-busy={loading || undefined}
          className="divide-y divide-border"
        >
          {loading
            ? Array.from({ length: loadingRows }, (_, index) => (
                <li key={`loading-${index}`} className="space-y-3 px-4 py-4">
                  <Skeleton className="h-4 w-2/3" />
                  <div className="grid grid-cols-2 gap-3">
                    <Skeleton className="h-8" />
                    <Skeleton className="h-8" />
                  </div>
                </li>
              ))
            : rows.map((row) => {
                const [first, ...rest] = row.getVisibleCells();
                return (
                  <li
                    key={row.id}
                    className={cn(
                      'space-y-3 px-4 py-4',
                      clickable &&
                        'cursor-pointer transition-colors hover:bg-muted/40 active:bg-muted/60',
                    )}
                    {...rowLink(getRowHref?.(row.original))}
                  >
                    {first ? (
                      <div
                        className={cn(
                          'min-w-0 wrap-break-word',
                          metaClass(first.column.columnDef.meta),
                        )}
                      >
                        {flexRender(first.column.columnDef.cell, first.getContext())}
                      </div>
                    ) : null}
                    {rest.length > 0 ? (
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                        {rest.map((cell) => (
                          <div key={cell.id} className="min-w-0">
                            <dt className="text-xs text-muted-foreground">
                              {headerOf(cell.column.id)}
                            </dt>
                            <dd
                              className={cn(
                                'mt-1 min-w-0 text-sm wrap-break-word',
                                metaClass(cell.column.columnDef.meta),
                              )}
                            >
                              {flexRender(cell.column.columnDef.cell, cell.getContext())}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    ) : null}
                  </li>
                );
              })}
        </ul>
        {showEmpty ? (
          <div className={rows.length > 0 ? 'border-t border-border' : undefined}>{empty}</div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={cn('overflow-hidden rounded-2xl border border-border bg-surface', className)}>
      <table className="w-full border-collapse text-sm" aria-busy={loading || undefined}>
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-muted/50">
          {headerGroups.map((group) => (
            <tr key={group.id}>
              {group.headers.map((header) => (
                <th
                  key={header.id}
                  scope="col"
                  className={cn(
                    'h-11 px-4 text-start text-xs font-medium whitespace-nowrap text-muted-foreground',
                    metaClass(header.column.columnDef.meta),
                  )}
                >
                  {header.isPlaceholder
                    ? null
                    : flexRender(header.column.columnDef.header, header.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody className="divide-y divide-border">
          {loading
            ? Array.from({ length: loadingRows }, (_, index) => (
                <tr key={`loading-${index}`}>
                  {Array.from({ length: columnCount }, (_, cell) => (
                    <td key={cell} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-full max-w-48" />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr
                  key={row.id}
                  className={cn(
                    'transition-colors hover:bg-muted/40',
                    clickable && 'cursor-pointer',
                  )}
                  {...rowLink(getRowHref?.(row.original))}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cn(
                        'px-4 py-3.5 align-middle wrap-break-word',
                        metaClass(cell.column.columnDef.meta),
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
        </tbody>
      </table>
      {showEmpty ? <div className="border-t border-border">{empty}</div> : null}
    </div>
  );
}
