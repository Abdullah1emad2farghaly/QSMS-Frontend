import { Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { FormField, Input } from '@/components/ui';
import { cn } from '@/lib/utils/cn';

/** The API's limit for `search` (Swagger 0.86.0: at most 100 characters). */
export const MAX_SEARCH_LENGTH = 100;
const SEARCH_DELAY_MS = 350;

interface ListSearchFieldProps {
  /** The search the list is showing now (from the URL), already trimmed. */
  value: string;
  /** Called with the trimmed text after a short pause in typing, or at once when cleared. */
  onSearch: (search: string) => void;
  label: string;
  /** What can be searched, said under the field. */
  hint?: string;
  placeholder?: string;
  className?: string;
}

/**
 * A server-side list search: the list asks the API (`search`) after a short
 * pause in typing, so its count and pages are always the matches. The field
 * keeps what is typed; a search changed elsewhere (back button, a "clear"
 * button) is shown in it.
 */
export function ListSearchField({
  value,
  onSearch,
  label,
  hint,
  placeholder,
  className,
}: ListSearchFieldProps) {
  const { t } = useTranslation('common');
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);

  // The search changed outside this field: show it.
  if (value !== shown) {
    setShown(value);
    if (value !== draft.trim()) setDraft(value);
  }

  useEffect(() => {
    const next = draft.trim();
    if (next === value) return undefined;
    const timer = window.setTimeout(() => onSearch(next), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, value, onSearch]);

  return (
    <FormField label={label} hint={hint} className={className}>
      {(control) => (
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            {...control}
            type="search"
            value={draft}
            maxLength={MAX_SEARCH_LENGTH}
            autoComplete="off"
            enterKeyHint="search"
            placeholder={placeholder}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                if (draft.trim() !== value) onSearch(draft.trim());
              }
            }}
            className={cn('ps-9', draft !== '' && 'pe-10')}
          />
          {draft !== '' ? (
            <button
              type="button"
              onClick={() => {
                setDraft('');
                onSearch('');
              }}
              aria-label={t('actions.clearSearch')}
              className="absolute end-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <X aria-hidden className="size-4" />
            </button>
          ) : null}
        </div>
      )}
    </FormField>
  );
}
