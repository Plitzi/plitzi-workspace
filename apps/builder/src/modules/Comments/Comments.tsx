import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback, useEffect, useMemo, useState } from 'react';

import { COMMENT_DELETE_AFTER_DAYS } from '@plitzi/sdk-shared/comments';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';

import CommentsContext from './CommentsContext';
import CommentComposer from './components/CommentComposer';
import CommentThreadCard from './components/CommentThreadCard';
import ReviewLinks from './components/ReviewLinks';
import TidyUp from './components/TidyUp';
import { COMMENTS_SHOWN, PINS_MODES, PINS_QUIET, shownThreads } from './helpers';

import type { CommentsShown } from './helpers';
import type { ChangeEvent } from 'react';

/**
 * The space's comments, in the builder's sidebar: a new one on the element selected, then the threads — those still
 * waiting first — each answered, resolved or reopened in place. A pin on the canvas brings its element's threads here.
 */
const Comments = () => {
  const [elementSelected] = useBuilderStore('elementSelected');
  const {
    threads,
    viewerId,
    waitingForYou,
    loading,
    failed,
    focus,
    pinsMode,
    setPinsMode,
    pinsQuiet,
    setPinsQuiet,
    canModerate,
    writable,
    settings,
    setDeleteAfter
  } = use(CommentsContext);
  const [shown, setShown] = useState<CommentsShown>('pending');
  const [onlySelected, setOnlySelected] = useState(false);
  // The elements a gathered pin stands for, until the person shows them all again.
  const [onlyIds, setOnlyIds] = useState<string[] | undefined>();

  // A pin or a new comment brings its thread forward: shown whatever the filters were.
  useEffect(() => {
    if (!focus) {
      return;
    }

    const thread = threads.find(each => each.id === focus.threadId);
    setShown(thread?.status === 'resolved' ? 'all' : 'pending');
    setOnlySelected(focus.elementId !== undefined);
    setOnlyIds(focus.elementIds);
    // Answered once per request: the threads moving afterwards must not undo what the person chose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);

  const listed = useMemo(
    () =>
      shownThreads(threads, shown, onlySelected && elementSelected ? elementSelected : undefined, viewerId).filter(
        thread => !onlyIds || onlyIds.includes(thread.elementId)
      ),
    [elementSelected, onlyIds, onlySelected, shown, threads, viewerId]
  );

  // "For you" says how many wait on the reader: where the header's count leads.
  const chips = useMemo(
    () =>
      COMMENTS_SHOWN.map(option =>
        option.value === 'mine' && waitingForYou > 0
          ? { ...option, label: `${option.label} · ${String(waitingForYou)}` }
          : option
      ),
    [waitingForYou]
  );

  const handleOnlySelected = useCallback((e: ChangeEvent<HTMLInputElement>) => setOnlySelected(e.target.checked), []);

  const handlePins = useCallback(
    (value: string) => setPinsMode(PINS_MODES.find(mode => mode.value === value)?.value ?? 'all'),
    [setPinsMode]
  );

  const handleQuiet = useCallback(
    (value: string) => setPinsQuiet(PINS_QUIET.find(quiet => quiet.value === value)?.value ?? 'twoWeeks'),
    [setPinsQuiet]
  );

  const handleShowAll = useCallback(() => setOnlyIds(undefined), []);

  const handleDeleteAfter = useCallback(
    (value: string) => {
      const days = COMMENT_DELETE_AFTER_DAYS.find(each => String(each) === value);
      if (days) {
        void setDeleteAfter(days);
      }
    },
    [setDeleteAfter]
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-ui-line flex flex-col gap-2 border-b p-2">
        <CommentComposer />
      </div>
      <div className="border-ui-line flex flex-col gap-2 border-b p-2">
        <FilterChips label="Show" options={chips} value={shown} onChange={setShown} />
        <Checkbox
          size="xs"
          label="Only the selected element"
          checked={onlySelected}
          disabled={!elementSelected}
          onChange={handleOnlySelected}
        />
        <span className="flex items-end gap-2">
          <Select size="xs" label="Pins on the canvas" value={pinsMode} onChange={handlePins} className="min-w-0 grow">
            {PINS_MODES.map(mode => (
              <option key={mode.value} value={mode.value}>
                {mode.label}
              </option>
            ))}
          </Select>
          <Select
            size="xs"
            label="Hide when untouched for"
            value={pinsQuiet}
            disabled={pinsMode === 'off'}
            onChange={handleQuiet}
            className="min-w-0 grow"
          >
            {PINS_QUIET.map(quiet => (
              <option key={quiet.value} value={quiet.value}>
                {quiet.label}
              </option>
            ))}
          </Select>
        </span>
        {writable && <TidyUp />}
        {writable && canModerate && (
          <Select
            size="xs"
            label="Delete done threads after"
            title="Resolved threads, and guests’ the team never approved, untouched this long — for everyone on the space"
            value={String(settings.deleteAfterDays)}
            onChange={handleDeleteAfter}
          >
            {COMMENT_DELETE_AFTER_DAYS.map(days => (
              <option key={days} value={String(days)}>
                {days === 30 ? '1 month' : `${String(days / 7)} ${days === 7 ? 'week' : 'weeks'}`}
              </option>
            ))}
          </Select>
        )}
        {onlyIds && (
          <span className="text-ui-fg-muted flex items-center gap-2 text-[11px]">
            <span className="grow">Threads on {String(onlyIds.length)} elements close together</span>
            <button type="button" className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer" onClick={handleShowAll}>
              Show all
            </button>
          </span>
        )}
        <ReviewLinks />
      </div>
      <div className="flex min-h-0 grow flex-col overflow-y-auto">
        {listed.length > 0 && (
          <ul className="flex flex-col">
            {listed.map(thread => (
              <CommentThreadCard key={thread.id} thread={thread} focused={focus?.threadId === thread.id} />
            ))}
          </ul>
        )}
        {failed && <p className="p-3 text-xs text-red-600 dark:text-red-400">The comments could not be read.</p>}
        {!failed && loading && <p className="text-ui-fg-subtle p-3 text-xs">Loading…</p>}
        {!failed && !loading && listed.length === 0 && (
          <EmptyState
            size="panel"
            icon="fa-regular fa-comment"
            title={threads.length === 0 ? 'No comments yet' : 'Nothing here'}
            description={
              threads.length === 0
                ? 'Select an element and say what should change: the team sees it here, pinned to the element.'
                : shown === 'mine'
                  ? 'Nothing waits on you: no open thread is assigned to you or mentions you.'
                  : 'No thread matches what is shown: try All, or another element.'
            }
          />
        )}
      </div>
    </div>
  );
};

export default Comments;
