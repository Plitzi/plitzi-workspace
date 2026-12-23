import { useCallback, useRef } from 'react';

import type { ChangeEvent, KeyboardEvent } from 'react';

export type InspectorSearchProps = {
  value: string;
  onChange: (value: string) => void;
};

/**
 * Finds the category that holds a property — by its CSS name, or the category's title — and opens it. It stays at the
 * top while the categories scroll under it.
 */
const InspectorSearch = ({ value, onChange }: InspectorSearchProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = useCallback((e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value), [onChange]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      // Escape empties the search first; only an empty one lets it through to the canvas, which deselects on it.
      if (e.key === 'Escape' && value) {
        e.stopPropagation();
        onChange('');
      }
    },
    [onChange, value]
  );

  const handleClear = useCallback(() => {
    onChange('');
    inputRef.current?.focus();
  }, [onChange]);

  return (
    <div className="border-ui-line bg-ui-panel sticky top-0 z-10 border-b px-3 py-2">
      <label className="bg-ui-hover focus-within:ring-primary-500/30 dark:focus-within:ring-primary-400/30 hover:border-ui-fg-subtle/50 flex h-6.5 cursor-text items-center gap-2 rounded-sm border border-transparent pr-1 pl-2 transition-colors duration-150 focus-within:ring-2">
        <i aria-hidden className="fa-solid fa-magnifying-glass text-ui-fg-subtle text-xs" />
        <input
          ref={inputRef}
          type="text"
          className="text-ui-fg placeholder:text-ui-fg-subtle min-w-0 grow border-0 bg-transparent p-0 text-xs outline-none focus:ring-0"
          value={value}
          placeholder="Find a property"
          title="By its name or its CSS: gap, shadow, z-index"
          aria-label="Find a style property"
          onChange={handleChange}
          onKeyDown={handleKeyDown}
        />
        {value && (
          <button
            type="button"
            className="focus-visible:outline-primary-500 text-ui-fg-subtle hover:bg-ui-active hover:text-ui-fg flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-xs focus-visible:outline-2"
            title="Clear the search"
            aria-label="Clear the search"
            onClick={handleClear}
          >
            <i className="fa-solid fa-xmark text-xs" />
          </button>
        )}
      </label>
    </div>
  );
};

export default InspectorSearch;
