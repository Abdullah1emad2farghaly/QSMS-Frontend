import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Combobox, type ComboboxOption } from './Combobox';

const OPTIONS: ComboboxOption[] = [
  { value: 'cai', label: 'القاهرة', keywords: ['Cairo'] },
  { value: 'giz', label: 'الجيزة', keywords: ['Giza'] },
  { value: 'alx', label: 'الإسكندرية', keywords: ['Alexandria'] },
  { value: 'asw', label: 'أسوان', disabled: true },
];

function Single({
  disabled,
  onValue,
}: {
  disabled?: boolean;
  onValue?: (value: string | null) => void;
}) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <Combobox
      options={OPTIONS}
      placeholder="Choose a governorate"
      clearable
      disabled={disabled}
      value={value}
      onChange={(next) => {
        setValue(next);
        onValue?.(next);
      }}
    />
  );
}

function openList() {
  return userEvent.click(screen.getByRole('button', { name: /choose a governorate/i }));
}

describe('Combobox', () => {
  it('filters Arabic options ignoring letter variants and highlights the match', async () => {
    render(<Single />);
    await openList();

    await userEvent.type(screen.getByRole('combobox'), 'اسكندريه');

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(1);
    expect(options[0]?.querySelector('mark')).not.toBeNull();
  });

  it('searches hidden keywords too', async () => {
    render(<Single />);
    await openList();
    await userEvent.type(screen.getByRole('combobox'), 'giza');
    expect(screen.getByRole('option', { name: 'الجيزة' })).toBeInTheDocument();
  });

  it('selects with the keyboard, skipping disabled options, then closes', async () => {
    const onValue = vi.fn();
    render(<Single onValue={onValue} />);
    await openList();

    const search = screen.getByRole('combobox');
    // Starts on the first option; the last one is disabled, so the third ArrowDown stays put.
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(search).toHaveAttribute('aria-activedescendant', expect.stringContaining('option-2'));
    await userEvent.keyboard('{Enter}');

    expect(onValue).toHaveBeenCalledWith('alx');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'الإسكندرية' })).toBeInTheDocument();
  });

  it('keeps the list open while typing and shows an empty state for no matches', async () => {
    render(<Single />);
    await openList();
    await userEvent.type(screen.getByRole('combobox'), 'zzz');
    expect(screen.getByText(/No matches/)).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveValue('zzz');
  });

  it('clears the selection', async () => {
    const onValue = vi.fn();
    render(<Single onValue={onValue} />);
    await openList();
    await userEvent.click(screen.getByRole('option', { name: 'القاهرة' }));
    await userEvent.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onValue).toHaveBeenLastCalledWith(null);
  });

  it('shows loading and error states, with retry', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <Combobox options={[]} value={null} onChange={() => undefined} loading placeholder="Pick" />,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(within(document.body).getAllByRole('status')[0]).toHaveTextContent('Loading…');

    rerender(
      <Combobox
        options={[]}
        value={null}
        onChange={() => undefined}
        error="Could not load"
        onRetry={onRetry}
        placeholder="Pick"
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('supports multiple selection and stays open', async () => {
    const onChange = vi.fn();
    function Multi() {
      const [value, setValue] = useState<string[]>([]);
      return (
        <Combobox
          multiple
          options={OPTIONS}
          value={value}
          placeholder="Choose a governorate"
          onChange={(next) => {
            setValue(next);
            onChange(next);
          }}
        />
      );
    }
    render(<Multi />);
    await openList();
    await userEvent.click(screen.getByRole('option', { name: 'القاهرة' }));
    await userEvent.click(screen.getByRole('option', { name: 'الجيزة' }));

    expect(onChange).toHaveBeenLastCalledWith(['cai', 'giz']);
    expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');
    expect(screen.getByRole('option', { name: 'القاهرة' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('is not interactive when disabled', () => {
    render(<Single disabled />);
    expect(screen.getByRole('button', { name: /choose a governorate/i })).toBeDisabled();
  });
});
