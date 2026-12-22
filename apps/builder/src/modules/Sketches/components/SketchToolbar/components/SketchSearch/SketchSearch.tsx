import Input from '@plitzi/plitzi-ui/Input';
import clsx from 'clsx';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { FormEvent } from 'react';

export type SketchSearchProps = {
  query: string;
  onQuery: (query: string) => void;
  /** How many a search found; Enter goes to the next. */
  found: number;
  onNextFound: (e: FormEvent) => void;
};

/**
 * Finding on the sketch: a field on a toolbar wide enough for it; on a narrower one a button that opens it, and it
 * stays open while something is searched for.
 */
const SketchSearch = ({ query, onQuery, found, onNextFound }: SketchSearchProps) => {
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const expanded = open || query !== '';

  useEffect(() => {
    if (open) {
      field.current?.focus();
    }
  }, [open]);

  const handleOpen = useCallback(() => setOpen(true), []);

  const handleBlur = useCallback(() => setOpen(false), []);

  return (
    <form role="search" className="flex min-w-0 items-center gap-1" onSubmit={onNextFound}>
      <button
        type="button"
        aria-label="Find on the sketch"
        title="Search the sketch by text, kind or token"
        className={clsx(
          'border-ui-line text-ui-fg-muted hover:bg-ui-hover hover:text-ui-fg flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md border @5xl:hidden',
          { hidden: expanded }
        )}
        onClick={handleOpen}
      >
        <i className="fa-solid fa-magnifying-glass text-xs" aria-hidden />
      </button>
      <div className={clsx('w-48 min-w-0 shrink', { 'hidden @5xl:block': !expanded })}>
        <Input
          ref={field}
          size="xs"
          aria-label="Find on the sketch"
          placeholder="Search text, kind or token"
          value={query}
          onChange={onQuery}
          onBlur={handleBlur}
        />
      </div>
      {query !== '' && (
        <span className="text-ui-fg-subtle shrink-0 text-xs whitespace-nowrap tabular-nums" aria-live="polite">
          {`${String(found)} found`}
        </span>
      )}
    </form>
  );
};

export default SketchSearch;
