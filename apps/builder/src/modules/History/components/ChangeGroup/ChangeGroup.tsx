import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import ActivityCompactContext from '../../ActivityCompactContext';
import {
  authorLabel,
  FOLDED_LINES,
  formatTime,
  groupLines,
  groupRange,
  groupReasons,
  groupThreads,
  MUTED,
  ORIGIN_LABEL,
  ORIGIN_TONE,
  STEP_LABEL
} from '../../helpers';
import useRollbackDraft from '../../hooks/useRollbackDraft';
import LineLabel from '../LineLabel';
import SaveDetail from '../SaveDetail';
import ThreadLink from '../ThreadLink';

import type { ChangeGroup as Group } from '../../helpers';

export type ChangeGroupProps = { group: Group };

/**
 * A row of the timeline: who, from where and when, and what it did — one line per thing. Unfolded, every save it groups
 * on its own, with the fields each one changed.
 */
const ChangeGroup = ({ group }: ChangeGroupProps) => {
  const compact = use(ActivityCompactContext);
  const [open, setOpen] = useState(false);
  const newest = group.changes[0];
  const lines = groupLines(group);
  const reasons = groupReasons(group);
  const threads = groupThreads(group);
  const hidden = lines.length - FOLDED_LINES;

  const handleToggle = useCallback(() => setOpen(value => !value), []);

  const rollback = useRollbackDraft();

  const handleRollback = useCallback(
    () => void rollback({ seq: newest.seq, label: `change #${String(newest.seq)}` }),
    [newest.seq, rollback]
  );

  return (
    <li className="border-ui-line border-b">
      <button
        type="button"
        className={clsx(
          'focus-visible:ring-primary-500 hover:bg-ui-hover flex w-full cursor-pointer flex-col gap-1 px-3 text-left focus:outline-none focus-visible:ring-1 focus-visible:ring-inset',
          { 'py-2': !compact, 'py-1': compact }
        )}
        aria-expanded={open}
        onClick={handleToggle}
      >
        <span className="flex min-w-0 items-center gap-2 text-xs">
          <span className={clsx('shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium', ORIGIN_TONE[newest.origin])}>
            {ORIGIN_LABEL[newest.origin]}
          </span>
          <span className="text-ui-fg shrink-0 truncate font-medium">{authorLabel(newest)}</span>
          {compact && !open && (
            <span className="text-ui-fg-muted min-w-0 truncate">{lines.at(0)?.text ?? newest.summary}</span>
          )}
          {newest.step && (
            <span
              className="bg-ui-raised text-ui-fg-muted shrink-0 rounded px-1.5 py-0.5 text-[11px]"
              title={STEP_LABEL[newest.step].title}
            >
              <i className={clsx('mr-1', STEP_LABEL[newest.step].icon)} aria-hidden />
              {STEP_LABEL[newest.step].label}
            </span>
          )}
          {!compact && (
            <span className={clsx('ml-auto shrink-0 font-mono text-[11px]', MUTED)} title="Change number">
              {groupRange(group)}
            </span>
          )}
          <span className={clsx('shrink-0 text-[11px]', MUTED, { 'ml-auto': compact })}>{formatTime(newest.at)}</span>
        </span>
        {(!compact || open) &&
          reasons.map(reason => (
            <span key={reason} className="text-ui-fg-muted flex min-w-0 items-baseline gap-1.5 text-xs italic">
              <i className="fa-solid fa-quote-left w-3 shrink-0 text-center text-[10px] not-italic" aria-hidden />
              <span className="min-w-0 break-words" title="What the person asked for">
                {reason}
              </span>
            </span>
          ))}
        {!open && !compact && (
          <span className="text-ui-fg-muted flex flex-col">
            {lines.slice(0, FOLDED_LINES).map(line => (
              <LineLabel key={line.text} line={line} />
            ))}
          </span>
        )}
        {!open && !compact && hidden > 0 && <span className={clsx('text-[11px]', MUTED)}>{`and ${hidden} more`}</span>}
        {!open && !compact && group.changes.length > 1 && (
          <span className={clsx('text-[11px]', MUTED)}>{`${group.changes.length} saves — open to see each`}</span>
        )}
      </button>
      {threads.length > 0 && (!compact || open) && (
        <span className="text-primary-700 dark:text-primary-300 flex flex-wrap gap-x-3 px-3 pb-2 text-[11px]">
          {threads.map(threadId => (
            <ThreadLink key={threadId} threadId={threadId}>
              <i className="fa-regular fa-comment mr-1" aria-hidden />
              Made for a comment
            </ThreadLink>
          ))}
        </span>
      )}
      {open && (
        <ol className="divide-ui-line border-ui-line mx-3 mb-2 flex flex-col divide-y border-l-2 pl-2">
          {group.changes.map(change => (
            <SaveDetail key={change.seq} change={change} />
          ))}
        </ol>
      )}
      {open && newest.document !== 'functions' && newest.document !== 'data' && (
        <span className="flex justify-end px-3 pb-2">
          <button
            type="button"
            className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer text-[11px]"
            title="The draft's pages, components and styles as they were right after this"
            onClick={handleRollback}
          >
            <i className="fa-solid fa-clock-rotate-left mr-1" aria-hidden />
            Roll the draft back to here
          </button>
        </span>
      )}
    </li>
  );
};

export default ChangeGroup;
