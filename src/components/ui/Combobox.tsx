import {
  Check,
  ChevronsUpDown,
  CircleAlert,
  LoaderCircle,
  RotateCw,
  Search,
  SearchX,
  X,
} from 'lucide-react';
import { Popover } from 'radix-ui';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils/cn';
import { findMatchRange, matchesSearch } from '@/lib/utils/search';

import { fieldControlClassName } from './field-styles';

export interface ComboboxOption {
  value: string;
  label: string;
  /** Secondary line, also searched. */
  description?: string;
  /** Extra search terms that are not displayed (codes, alternative names). */
  keywords?: readonly string[];
  disabled?: boolean;
}

export interface ComboboxRenderState {
  selected: boolean;
  active: boolean;
  /** Wraps the part of `text` that matches the current search in a highlight. */
  highlight: (text: string) => ReactNode;
}

interface ComboboxBaseProps<TOption extends ComboboxOption> {
  id?: string;
  options: readonly TOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  /** Options are being fetched. */
  loading?: boolean;
  /** Message shown when options failed to load. */
  error?: string | null;
  onRetry?: () => void;
  disabled?: boolean;
  /** Shows a button that clears the selection. */
  clearable?: boolean;
  /** Shown when there are no options at all (not just no search results). */
  emptyMessage?: string;
  renderOption?: (option: TOption, state: ComboboxRenderState) => ReactNode;
  /** Every search keystroke. Pair with `filter="none"` for server-side search. */
  onSearchChange?: (query: string) => void;
  /** `client` (default): filter `options` locally. `none`: show `options` as given. */
  filter?: 'client' | 'none';
  onOpenChange?: (open: boolean) => void;
  /** Called when the popup closes, so form libraries can mark the field touched. */
  onBlur?: () => void;
  className?: string;
  'aria-describedby'?: string | undefined;
  'aria-invalid'?: boolean | undefined;
  'aria-required'?: boolean | undefined;
  'aria-labelledby'?: string | undefined;
}

interface ComboboxSingleProps<TOption extends ComboboxOption> extends ComboboxBaseProps<TOption> {
  multiple?: false;
  value: string | null;
  onChange: (value: string | null, option: TOption | null) => void;
}

interface ComboboxMultipleProps<TOption extends ComboboxOption> extends ComboboxBaseProps<TOption> {
  multiple: true;
  value: readonly string[];
  onChange: (value: string[], options: TOption[]) => void;
  /** How many selected chips the trigger shows before "+N". */
  maxVisibleChips?: number;
}

export type ComboboxProps<TOption extends ComboboxOption = ComboboxOption> =
  ComboboxSingleProps<TOption> | ComboboxMultipleProps<TOption>;

/** Options rendered per batch; more are added as the list scrolls (large lists stay fast). */
const RENDER_BATCH = 60;
const PAGE_JUMP = 10;

function firstEnabledIndex(options: readonly ComboboxOption[], from = 0, step = 1): number {
  for (let index = from; index >= 0 && index < options.length; index += step) {
    if (!options[index]?.disabled) return index;
  }
  return -1;
}

/**
 * Searchable select. Single or multiple selection, keyboard navigation,
 * Arabic-aware matching with highlighting, async loading/error/empty states,
 * RTL via Radix direction context, and incremental rendering for long lists.
 *
 * Accessibility: the trigger opens a popup with a search `combobox` input that
 * controls a `listbox` through `aria-activedescendant`; focus stays in the input.
 */
export function Combobox<TOption extends ComboboxOption>(props: ComboboxProps<TOption>) {
  const {
    id,
    options,
    placeholder,
    searchPlaceholder,
    loading = false,
    error = null,
    onRetry,
    disabled = false,
    clearable = false,
    emptyMessage,
    renderOption,
    onSearchChange,
    filter = 'client',
    onOpenChange,
    onBlur,
    className,
  } = props;

  const { t } = useTranslation();
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const [renderLimit, setRenderLimit] = useState(RENDER_BATCH);
  const searchRef = useRef<HTMLInputElement>(null);

  // Normalized once per value change so the memos below don't recompute on every render.
  const valueProp: string | null | readonly string[] = props.value;
  const selectedValues = useMemo<readonly string[]>(
    () => (typeof valueProp === 'string' ? [valueProp] : (valueProp ?? [])),
    [valueProp],
  );
  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);
  const selectedOptions = useMemo(
    () =>
      selectedValues
        .map((value) => options.find((option) => option.value === value))
        .filter((option): option is TOption => option !== undefined),
    [options, selectedValues],
  );

  const filtered = useMemo(
    () =>
      filter === 'none' || !query.trim()
        ? options
        : options.filter((option) =>
            matchesSearch(query, option.label, option.description, ...(option.keywords ?? [])),
          ),
    [filter, options, query],
  );
  const visible = filtered.slice(0, renderLimit);
  const hiddenCount = filtered.length - visible.length;

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    document
      .getElementById(`${baseId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open, baseId]);

  function changeOpen(next: boolean, initialQuery = '') {
    if (disabled && next) return;
    setOpen(next);
    onOpenChange?.(next);

    if (next) {
      setQuery(initialQuery);
      setRenderLimit(RENDER_BATCH);
      onSearchChange?.(initialQuery);
      const selectedIndex = initialQuery
        ? -1
        : options.findIndex((option) => selectedSet.has(option.value));
      const start = selectedIndex >= 0 ? selectedIndex : firstEnabledIndex(options);
      setActiveIndex(start);
      if (start >= RENDER_BATCH) setRenderLimit(start + RENDER_BATCH);
    } else {
      onBlur?.();
    }
  }

  function changeQuery(next: string) {
    setQuery(next);
    setRenderLimit(RENDER_BATCH);
    onSearchChange?.(next);
    const nextFiltered =
      filter === 'none' || !next.trim()
        ? options
        : options.filter((option) =>
            matchesSearch(next, option.label, option.description, ...(option.keywords ?? [])),
          );
    setActiveIndex(firstEnabledIndex(nextFiltered));
  }

  function select(option: TOption) {
    if (option.disabled) return;

    if (props.multiple) {
      const nextValues = selectedSet.has(option.value)
        ? props.value.filter((value) => value !== option.value)
        : [...props.value, option.value];
      const nextOptions = nextValues
        .map((value) => options.find((candidate) => candidate.value === value))
        .filter((candidate): candidate is TOption => candidate !== undefined);
      props.onChange(nextValues, nextOptions);
      return;
    }

    props.onChange(option.value, option);
    changeOpen(false);
  }

  function clear() {
    if (props.multiple) props.onChange([], []);
    else props.onChange(null, null);
  }

  function moveActive(target: number) {
    if (filtered.length === 0) return;
    const clamped = Math.min(Math.max(target, 0), filtered.length - 1);
    const direction = target >= activeIndex ? 1 : -1;
    let next = firstEnabledIndex(filtered, clamped, direction);
    if (next < 0) next = firstEnabledIndex(filtered, clamped, -direction);
    if (next < 0) return;
    setActiveIndex(next);
    if (next >= renderLimit) setRenderLimit(next + RENDER_BATCH);
  }

  function handleSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(activeIndex + 1 >= filtered.length ? 0 : activeIndex + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(activeIndex <= 0 ? filtered.length - 1 : activeIndex - 1);
        break;
      case 'PageDown':
        event.preventDefault();
        moveActive(activeIndex + PAGE_JUMP);
        break;
      case 'PageUp':
        event.preventDefault();
        moveActive(activeIndex - PAGE_JUMP);
        break;
      case 'Home':
        if (event.ctrlKey || !query) {
          event.preventDefault();
          moveActive(0);
        }
        break;
      case 'End':
        if (event.ctrlKey || !query) {
          event.preventDefault();
          moveActive(filtered.length - 1);
        }
        break;
      case 'Enter': {
        event.preventDefault();
        const option = filtered[activeIndex];
        if (option) select(option);
        break;
      }
      case 'Tab':
        changeOpen(false);
        break;
      default:
        break;
    }
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (open || disabled) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      changeOpen(true);
      return;
    }
    // Typing on the closed trigger opens it and starts searching.
    if (
      event.key.length === 1 &&
      event.key !== ' ' &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey
    ) {
      event.preventDefault();
      changeOpen(true, event.key);
    }
  }

  function highlight(text: string): ReactNode {
    const range = findMatchRange(text, query);
    if (!range) return text;
    const [start, end] = range;
    return (
      <>
        {text.slice(0, start)}
        <mark className="rounded-[3px] bg-accent/25 px-px text-inherit dark:bg-accent/30">
          {text.slice(start, end)}
        </mark>
        {text.slice(end)}
      </>
    );
  }

  const hasValue = selectedValues.length > 0;
  const showClear = clearable && hasValue && !disabled;
  const maxChips = props.multiple ? (props.maxVisibleChips ?? 2) : 0;

  return (
    <Popover.Root open={open} onOpenChange={(next) => changeOpen(next)}>
      <div className={cn('relative', className)}>
        <Popover.Trigger asChild>
          <button
            type="button"
            id={id}
            disabled={disabled}
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={open ? listboxId : undefined}
            aria-describedby={props['aria-describedby']}
            aria-invalid={props['aria-invalid']}
            aria-required={props['aria-required']}
            aria-labelledby={props['aria-labelledby']}
            onKeyDown={handleTriggerKeyDown}
            className={cn(
              fieldControlClassName,
              'flex items-center gap-2 text-start',
              showClear ? 'pe-[4.5rem]' : 'pe-10',
              open && 'border-primary ring-3 ring-ring/20',
            )}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              {!hasValue ? (
                <span className="truncate text-muted-foreground/80">
                  {loading ? t('combobox.loading') : (placeholder ?? t('combobox.placeholder'))}
                </span>
              ) : props.multiple ? (
                <>
                  {selectedOptions.slice(0, maxChips).map((option) => (
                    <span
                      key={option.value}
                      className="max-w-[10rem] truncate rounded-md bg-primary-soft px-2 py-0.5 text-sm text-primary"
                    >
                      {option.label}
                    </span>
                  ))}
                  {selectedValues.length > maxChips ? (
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {t('combobox.moreSelected', { count: selectedValues.length - maxChips })}
                    </span>
                  ) : null}
                </>
              ) : (
                <span className="truncate">
                  {selectedOptions[0]?.label ?? t('combobox.loading')}
                </span>
              )}
            </span>
          </button>
        </Popover.Trigger>

        <span className="pointer-events-none absolute inset-y-0 end-0 flex w-10 items-center justify-center text-muted-foreground">
          {loading && !open ? (
            <LoaderCircle aria-hidden className="size-4 animate-spin" />
          ) : (
            <ChevronsUpDown aria-hidden className="size-4" />
          )}
        </span>

        {showClear ? (
          <button
            type="button"
            onClick={clear}
            aria-label={t('combobox.clear')}
            className="absolute inset-y-0 end-9 my-auto flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <X aria-hidden className="size-4" />
          </button>
        ) : null}
      </div>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            searchRef.current?.focus();
          }}
          className="z-50 flex w-[var(--radix-popover-trigger-width)] min-w-[16rem] flex-col overflow-hidden rounded-xl border border-border bg-surface-raised shadow-overlay data-[state=closed]:animate-pop-out data-[state=open]:animate-pop-in"
          style={{ maxHeight: 'min(24rem, var(--radix-popover-content-available-height))' }}
        >
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-expanded
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                activeIndex >= 0 && filtered.length > 0 ? optionId(activeIndex) : undefined
              }
              aria-label={searchPlaceholder ?? t('combobox.search')}
              placeholder={searchPlaceholder ?? t('combobox.search')}
              value={query}
              onChange={(event) => changeQuery(event.target.value)}
              onKeyDown={handleSearchKeyDown}
              autoComplete="off"
              spellCheck={false}
              className="h-11 min-w-0 flex-1 bg-transparent text-[0.9375rem] outline-none placeholder:text-muted-foreground/70"
            />
            {loading ? (
              <LoaderCircle
                aria-hidden
                className="size-4 shrink-0 animate-spin text-muted-foreground"
              />
            ) : null}
          </div>

          {error ? (
            <div role="alert" className="flex flex-col items-center gap-3 px-4 py-6 text-center">
              <CircleAlert aria-hidden className="size-6 text-destructive" />
              <p className="text-sm text-foreground/85">{error}</p>
              {onRetry ? (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <RotateCw aria-hidden className="size-3.5" />
                  {t('actions.retry')}
                </button>
              ) : null}
            </div>
          ) : loading && options.length === 0 ? (
            <div role="status" className="space-y-1 p-2">
              <span className="sr-only">{t('combobox.loading')}</span>
              {[0, 1, 2, 3].map((row) => (
                <div
                  key={row}
                  className="h-9 animate-pulse rounded-md bg-muted motion-reduce:animate-none"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div role="status" className="flex flex-col items-center gap-2 px-4 py-7 text-center">
              <SearchX aria-hidden className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {options.length === 0
                  ? (emptyMessage ?? t('combobox.noOptions'))
                  : t('combobox.noResults', { query: query.trim() })}
              </p>
            </div>
          ) : (
            <ul
              id={listboxId}
              role="listbox"
              aria-multiselectable={props.multiple || undefined}
              aria-labelledby={props['aria-labelledby']}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
              onScroll={(event) => {
                const list = event.currentTarget;
                if (
                  hiddenCount > 0 &&
                  list.scrollTop + list.clientHeight > list.scrollHeight - 64
                ) {
                  setRenderLimit((limit) => limit + RENDER_BATCH);
                }
              }}
            >
              {visible.map((option, index) => {
                const selected = selectedSet.has(option.value);
                const active = index === activeIndex;
                return (
                  <li
                    key={option.value}
                    id={optionId(index)}
                    role="option"
                    aria-selected={selected}
                    aria-disabled={option.disabled || undefined}
                    onMouseMove={() =>
                      !option.disabled && activeIndex !== index && setActiveIndex(index)
                    }
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => select(option)}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.9375rem] transition-colors duration-75',
                      active && 'bg-muted',
                      selected && !props.multiple && 'font-medium text-primary',
                      option.disabled && 'cursor-not-allowed opacity-50',
                    )}
                  >
                    {props.multiple ? (
                      <span
                        aria-hidden
                        className={cn(
                          'flex size-[1.125rem] shrink-0 items-center justify-center rounded-[5px] border transition-colors',
                          selected
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-input',
                        )}
                      >
                        {selected ? <Check className="size-3" strokeWidth={3} /> : null}
                      </span>
                    ) : null}
                    <span className="min-w-0 flex-1">
                      {renderOption ? (
                        renderOption(option, { selected, active, highlight })
                      ) : (
                        <>
                          <span className="block truncate">{highlight(option.label)}</span>
                          {option.description ? (
                            <span className="block truncate text-sm text-muted-foreground">
                              {highlight(option.description)}
                            </span>
                          ) : null}
                        </>
                      )}
                    </span>
                    {!props.multiple && selected ? (
                      <Check aria-hidden className="size-4 shrink-0 text-primary" />
                    ) : null}
                  </li>
                );
              })}
              {hiddenCount > 0 ? (
                <li
                  role="presentation"
                  className="px-2.5 py-2 text-center text-xs text-muted-foreground"
                >
                  {t('combobox.moreResults', { count: hiddenCount })}
                </li>
              ) : null}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
