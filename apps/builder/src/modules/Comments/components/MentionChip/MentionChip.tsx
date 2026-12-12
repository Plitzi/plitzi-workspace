import { use, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import CommentsContext from '../../CommentsContext';
import { initialOf, mentionCardPlace, personLoad } from '../../helpers';

import type { CommentPerson } from '@plitzi/sdk-shared/comments';

export type MentionChipProps = { person: CommentPerson; text: string };

/**
 * A person named in a message: drawn apart from the words around it, and opened as a card that says who they are on
 * the space — whether it is the reader — and what waits on them: open threads given to them, and naming them.
 */
const MentionChip = ({ person, text }: MentionChipProps) => {
  const { threads, viewerId } = use(CommentsContext);
  const chip = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ top: number; left: number } | undefined>();
  const load = personLoad(threads, person.userId);
  const you = viewerId !== null && person.userId === viewerId;

  const handleToggle = useCallback(() => {
    const box = chip.current?.getBoundingClientRect();
    setPlace(open => (open || !box ? undefined : mentionCardPlace(box, window.innerWidth)));
  }, []);

  // Open, the card closes on a press elsewhere, on Escape, and when the page under it scrolls.
  useEffect(() => {
    if (!place) {
      return undefined;
    }

    const close = (event: Event) => {
      const target = event.target instanceof Node ? event.target : null;
      if (event.type === 'mousedown' && (card.current?.contains(target) || chip.current?.contains(target))) {
        return;
      }

      if (event instanceof KeyboardEvent && event.key !== 'Escape') {
        return;
      }

      setPlace(undefined);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    window.addEventListener('scroll', close, true);

    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [place]);

  return (
    <>
      <button
        ref={chip}
        type="button"
        aria-expanded={place !== undefined}
        className="text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-400/10 hover:bg-primary-100 dark:hover:bg-primary-400/20 cursor-pointer rounded px-0.5 font-medium"
        onClick={handleToggle}
      >
        {text}
      </button>
      {place &&
        createPortal(
          <div
            ref={card}
            role="dialog"
            aria-label={`@${person.name}`}
            className="bg-ui-overlay border-ui-line text-ui-fg fixed z-[1001] flex w-56 flex-col gap-2 rounded-lg border p-3 text-xs shadow-xl"
            style={{ top: `${String(place.top)}px`, left: `${String(place.left)}px` }}
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden
                className="bg-primary-100 text-primary-700 dark:bg-primary-400/20 dark:text-primary-200 flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
              >
                {initialOf(person.name)}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">
                  {person.name}
                  {you ? ' (you)' : ''}
                </span>
                <span className="text-ui-fg-subtle truncate text-[11px]">@{person.name} · on this space</span>
              </span>
            </span>
            <span className="border-ui-line text-ui-fg-muted flex flex-col gap-1 border-t pt-2 text-[11px]">
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-user-check w-3 text-[10px]" aria-hidden />
                {load.assigned} open {load.assigned === 1 ? 'thread' : 'threads'} given to {you ? 'you' : 'them'}
              </span>
              <span className="flex items-center gap-1.5">
                <i className="fa-solid fa-at w-3 text-[10px]" aria-hidden />
                {load.mentioned} open {load.mentioned === 1 ? 'thread names' : 'threads name'} {you ? 'you' : 'them'}
              </span>
            </span>
          </div>,
          chip.current?.ownerDocument.body ?? document.body
        )}
    </>
  );
};

export default MentionChip;
