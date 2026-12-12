import TextArea from '@plitzi/plitzi-ui/TextArea';
import clsx from 'clsx';
import { use, useCallback, useId, useMemo, useRef, useState } from 'react';

import CommentsContext from '../../CommentsContext';
import { mentionAsked, suggestedPeople, withMention } from '../../helpers';
import MentionOption from './components/MentionOption';

import type { CommentPerson } from '@plitzi/sdk-shared/comments';
import type { KeyboardEvent } from 'react';

export type MentionTextAreaProps = {
  id?: string;
  rows: number;
  placeholder?: string;
  'aria-label'?: string;
  value: string;
  onChange: (value: string) => void;
  /** A note only the team reads: the field itself tinted, at its full width — no frame around it to take room. */
  tone?: 'note';
};

/**
 * A comment's text area where `@` names someone who reaches the space: the people a name being written may be are
 * offered under it — arrows and Enter or Tab to pick, Escape to leave it as words, a click as well.
 */
const MentionTextArea = ({
  id,
  rows,
  placeholder,
  'aria-label': ariaLabel,
  value,
  onChange,
  tone
}: MentionTextAreaProps) => {
  const { people } = use(CommentsContext);
  const field = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<number | undefined>();
  const asked = mentionAsked(value, caret);
  const offered = useMemo(
    () => (asked && asked.start !== dismissed ? suggestedPeople(people, asked.query) : []),
    [asked, dismissed, people]
  );
  const open = offered.length > 0;

  const readCaret = useCallback(() => setCaret(field.current?.selectionStart ?? 0), []);

  const handleChange = useCallback(
    (next: string) => {
      onChange(next);
      setActive(0);
      setCaret(field.current?.selectionStart ?? next.length);
    },
    [onChange]
  );

  const handlePick = useCallback(
    (person: CommentPerson) => {
      if (!asked) {
        return;
      }

      const written = withMention(value, asked, caret, person.name);
      onChange(written.text);
      setCaret(written.caret);
      // The caret after the name, once the text area holds it.
      requestAnimationFrame(() => field.current?.setSelectionRange(written.caret, written.caret));
    },
    [asked, caret, onChange, value]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (!open || !asked) {
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        setActive(index => (index + (e.key === 'ArrowDown' ? 1 : offered.length - 1)) % offered.length);
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        handlePick(offered[Math.min(active, offered.length - 1)]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setDismissed(asked.start);
      }
    },
    [active, asked, handlePick, offered, open]
  );

  return (
    <div
      className={clsx('relative', {
        // The field's frame — the textarea's own box, which holds the border — not the textarea inside its padding.
        '[&_div:has(>textarea)]:border-amber-400/70 [&_div:has(>textarea)]:bg-amber-50 dark:[&_div:has(>textarea)]:border-amber-500/40 dark:[&_div:has(>textarea)]:bg-amber-500/10':
          tone === 'note'
      })}
    >
      <TextArea
        ref={field}
        size="sm"
        id={id}
        rows={rows}
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${String(active)}` : undefined}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onKeyUp={readCaret}
        onClick={readCaret}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="People to mention"
          className="bg-ui-overlay border-ui-line absolute top-full right-0 left-0 z-10 mt-1 max-h-40 overflow-y-auto rounded border py-1 shadow"
        >
          {offered.map((person, index) => (
            <MentionOption
              key={person.userId}
              id={`${listId}-${String(index)}`}
              person={person}
              active={index === active}
              onPick={handlePick}
            />
          ))}
        </ul>
      )}
    </div>
  );
};

export default MentionTextArea;
