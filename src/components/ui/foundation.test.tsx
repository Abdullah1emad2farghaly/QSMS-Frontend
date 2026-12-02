import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ColumnDef } from '@tanstack/react-table';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EmptyState } from '@/components/feedback';
import { toast, useToastStore } from '@/stores/toast.store';

import { DataTable } from './DataTable';
import { Pagination } from './Pagination';
import { StatusBadge } from './StatusBadge';
import { Toaster } from './Toaster';

interface Row {
  id: string;
  name: string;
  code: string;
}

const columns: ColumnDef<Row, unknown>[] = [
  { accessorKey: 'name', header: 'Name' },
  { accessorKey: 'code', header: 'Code' },
];

const NO_ROWS: Row[] = [];

afterEach(() => useToastStore.setState({ toasts: [] }));

describe('DataTable', () => {
  it('stacks rows as cards on phones and tablets (no sideways scrolling)', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query.includes('max-width'),
          media: query,
          onchange: null,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          addListener: () => undefined,
          removeListener: () => undefined,
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    render(
      <DataTable
        columns={columns}
        data={[{ id: '1', name: 'Al Noor School', code: 'SC-000001' }]}
        getRowId={(row) => row.id}
        caption="Schools"
      />,
      { wrapper: MemoryRouter },
    );

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Schools' });
    const [card] = within(list).getAllByRole('listitem');
    // The first column is the card's title; the others are labelled values.
    expect(card).toHaveTextContent('Al Noor School');
    expect(within(card as HTMLElement).getByRole('term')).toHaveTextContent('Code');
    expect(within(card as HTMLElement).getByRole('definition')).toHaveTextContent('SC-000001');
  });

  it('renders the given rows with an accessible caption', () => {
    render(
      <DataTable
        columns={columns}
        data={[{ id: 'a', name: 'Al Noor', code: 'SC-000001' }]}
        getRowId={(row) => row.id}
        caption="Schools"
      />,
      { wrapper: MemoryRouter },
    );
    const table = screen.getByRole('table', { name: 'Schools' });
    expect(within(table).getByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: 'SC-000001' })).toBeInTheDocument();
  });

  it('shows skeleton rows while loading and the empty state when there is nothing', () => {
    const { rerender } = render(
      <DataTable
        columns={columns}
        data={NO_ROWS}
        getRowId={(row) => row.id}
        caption="Schools"
        loading
        loadingRows={3}
      />,
      { wrapper: MemoryRouter },
    );
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('row')).toHaveLength(4); // header + 3 skeleton rows

    rerender(
      <DataTable
        columns={columns}
        data={NO_ROWS}
        getRowId={(row) => row.id}
        caption="Schools"
        empty={<EmptyState title="No schools yet" />}
      />,
    );
    expect(screen.getByText('No schools yet')).toBeInTheDocument();
  });

  it("opens a row's details from anywhere in the row", async () => {
    const user = userEvent.setup();
    const linked: ColumnDef<Row, unknown>[] = [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <a href="#own-link">{row.original.name}</a>,
      },
      { accessorKey: 'code', header: 'Code' },
    ];
    render(
      <MemoryRouter initialEntries={['/schools']}>
        <Routes>
          <Route
            path="/schools"
            element={
              <DataTable
                columns={linked}
                data={[{ id: 'a', name: 'Al Noor', code: 'SC-000001' }]}
                getRowId={(row) => row.id}
                getRowHref={(row) => `/schools/${row.id}`}
                caption="Schools"
              />
            }
          />
          <Route path="/schools/:id" element={<h1>School details</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    const row = screen.getAllByRole('row')[1] as HTMLElement;
    expect(row).toHaveClass('cursor-pointer');
    await user.click(within(row).getByRole('cell', { name: 'SC-000001' }));
    expect(await screen.findByRole('heading', { name: 'School details' })).toBeInTheDocument();
  });

  it("does not navigate when the row's own controls are used", async () => {
    const user = userEvent.setup();
    const linked: ColumnDef<Row, unknown>[] = [
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <button type="button">{row.original.name}</button>,
      },
      { accessorKey: 'code', header: 'Code' },
    ];
    render(
      <MemoryRouter initialEntries={['/schools']}>
        <Routes>
          <Route
            path="/schools"
            element={
              <DataTable
                columns={linked}
                data={[{ id: 'a', name: 'Al Noor', code: 'SC-000001' }]}
                getRowId={(row) => row.id}
                getRowHref={(row) => `/schools/${row.id}`}
                caption="Schools"
              />
            }
          />
          <Route path="/schools/:id" element={<h1>School details</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Al Noor' }));
    expect(screen.queryByRole('heading', { name: 'School details' })).not.toBeInTheDocument();
  });
});

describe('Pagination', () => {
  it('moves between pages and disables the edges', async () => {
    const onPageChange = vi.fn();
    render(<Pagination page={1} totalPages={3} total={42} onPageChange={onPageChange} />);

    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('renders nothing for a single page', () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} onPageChange={() => undefined} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe('StatusBadge', () => {
  it('always carries a text label, not colour alone', () => {
    render(<StatusBadge tone="success" label="Active" />);
    expect(screen.getByText('Active')).toBeInTheDocument();
  });
});

describe('Toaster', () => {
  it('shows a toast raised from anywhere and lets the user dismiss it', async () => {
    render(<Toaster />);
    act(() => toast.success('Saved', 'All changes are stored.'));

    expect(await screen.findByText('Saved')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});
