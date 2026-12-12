import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import clsx from 'clsx';
import { use, useCallback, useEffect, useMemo, useState } from 'react';

import { isCommentPending } from '@plitzi/sdk-shared/comments';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import InboxContext from '@pmodules/Notifications/InboxContext';
import { pageNameOf } from '@pmodules/Reviews/helpers';

import CommentsContext from './CommentsContext';
import CommentComposer from './components/CommentComposer';
import CommentSettings from './components/CommentSettings';
import ThreadDetail from './components/ThreadDetail';
import ThreadRow from './components/ThreadRow';
import { COMMENTS_SHOWN, elementOf, isForViewer, shownThreads, threadsByPage } from './helpers';

import type { CommentsShown } from './helpers';
import type { ChangeEvent } from 'react';

/**
 * The space's comments, in the builder's sidebar, in three places that never mix: the threads — by what they wait for,
 * under the page each is on — a thread opened whole, and, at the foot, a new comment on the element selected. How the
 * comments show and are kept is folded behind ⋯. A pin on the canvas opens its thread.
 */
const Comments = () => {
  const [[elementSelected, flat, components]] = useBuilderStore([
    'elementSelected',
    'schema.flat',
    'schema.components'
  ]);
  const { threads, viewerId, waitingForYou, loading, failed, focus } = use(CommentsContext);
  const [shown, setShown] = useState<CommentsShown>('pending');
  const [onlySelected, setOnlySelected] = useState(false);
  // The elements a gathered pin stands for, until the person shows them all again.
  const [onlyIds, setOnlyIds] = useState<string[] | undefined>();
  const [openId, setOpenId] = useState<string | undefined>();
  const [settingsOpen, setSettingsOpen] = useState(false);

  // A pin or a new comment brings its thread forward: opened whole, whatever the filters were. Answered once per
  // request, as it arrives: the threads moving afterwards must not undo what the person chose.
  const [answered, setAnswered] = useState<typeof focus>();
  if (focus !== answered) {
    setAnswered(focus);
    if (focus) {
      const thread = threads.find(each => each.id === focus.threadId);
      setShown(thread?.status === 'resolved' ? 'all' : 'pending');
      setOnlySelected(focus.elementId !== undefined);
      setOnlyIds(focus.elementIds);
      setOpenId(focus.elementIds && focus.elementIds.length > 1 ? undefined : focus.threadId);
    }
  }

  const listed = useMemo(
    () =>
      shownThreads(threads, shown, onlySelected && elementSelected ? elementSelected : undefined, viewerId).filter(
        thread => !onlyIds || onlyIds.includes(thread.elementId)
      ),
    [elementSelected, onlyIds, onlySelected, shown, threads, viewerId]
  );

  const sections = useMemo(() => threadsByPage(listed, pageId => pageNameOf(flat, pageId)), [flat, listed]);

  // Each tab says how many it holds that still wait: the reader's first, where the header's count leads.
  const tabs = useMemo(() => {
    const pending = threads.filter(thread => isCommentPending(thread.status)).length;

    return COMMENTS_SHOWN.map(option => {
      const count = option.value === 'mine' ? waitingForYou : option.value === 'pending' ? pending : 0;

      return {
        id: option.value,
        label: option.label,
        ...(count > 0
          ? {
              mark: (
                <span
                  className={clsx('min-w-4 rounded-full px-1 text-center text-[10px] leading-4 font-semibold', {
                    'bg-primary-600 text-white': option.value === 'mine',
                    'bg-ui-active text-ui-fg-muted': option.value !== 'mine'
                  })}
                >
                  {count}
                </span>
              )
            }
          : {})
      };
    });
  }, [threads, waitingForYou]);

  const opened = openId ? threads.find(thread => thread.id === openId) : undefined;
  const openedId = opened?.id;
  const { markReadAbout } = use(InboxContext);

  // A thread opened is read: the notices about it leave the bell, as if opened from the inbox.
  useEffect(() => {
    if (openedId) {
      markReadAbout({ threadIds: [openedId] });
    }
  }, [markReadAbout, openedId]);

  const handleOnlySelected = useCallback((e: ChangeEvent<HTMLInputElement>) => setOnlySelected(e.target.checked), []);

  const handleShowAll = useCallback(() => setOnlyIds(undefined), []);

  const handleOpen = useCallback((threadId: string) => setOpenId(threadId), []);

  const handleBack = useCallback(() => setOpenId(undefined), []);

  const handleSettings = useCallback(() => setSettingsOpen(open => !open), []);

  if (opened) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <ThreadDetail thread={opened} onBack={handleBack} />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-ui-line flex shrink-0 items-center gap-1 border-b px-2 py-1.5">
        <div className="min-w-0 grow">
          <ViewTabs label="Show" size="xs" dense tabs={tabs} selected={shown} onSelect={setShown} />
        </div>
        <button
          type="button"
          aria-expanded={settingsOpen}
          title="How the comments show and are kept"
          className={clsx(
            'text-ui-fg-muted hover:text-ui-fg hover:bg-ui-hover flex size-7 shrink-0 cursor-pointer items-center justify-center rounded',
            { 'bg-ui-active text-ui-fg': settingsOpen }
          )}
          onClick={handleSettings}
        >
          <i className="fa-solid fa-ellipsis" aria-hidden />
        </button>
      </div>
      {settingsOpen && <CommentSettings />}
      <div className="flex shrink-0 flex-col gap-1 px-3 pt-2">
        <Checkbox
          size="xs"
          label="Only the selected element"
          checked={onlySelected}
          disabled={!elementSelected}
          onChange={handleOnlySelected}
        />
        {onlyIds && (
          <span className="text-ui-fg-muted flex items-center gap-2 text-[11px]">
            <span className="grow">Threads on {String(onlyIds.length)} elements close together</span>
            <button type="button" className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer" onClick={handleShowAll}>
              Show all
            </button>
          </span>
        )}
      </div>
      <div className="flex min-h-0 grow flex-col overflow-y-auto">
        {sections.map(section => (
          <section key={section.pageId} aria-label={section.name}>
            <h3 className="text-ui-fg-subtle px-3 pt-3 pb-1 text-[10px] font-semibold tracking-wide uppercase">
              {section.name}
            </h3>
            <ul className="flex flex-col">
              {section.threads.map(thread => {
                const element = elementOf({ flat, components }, thread.elementId);

                return (
                  <ThreadRow
                    key={thread.id}
                    thread={thread}
                    label={element?.definition.label || thread.elementId}
                    removed={!element}
                    forYou={isCommentPending(thread.status) && isForViewer(thread, viewerId)}
                    onOpen={handleOpen}
                  />
                );
              })}
            </ul>
          </section>
        ))}
        {failed && <p className="p-3 text-xs text-red-600 dark:text-red-400">The comments could not be read.</p>}
        {!failed && loading && <p className="text-ui-fg-subtle p-3 text-xs">Loading…</p>}
        {!failed && !loading && listed.length === 0 && (
          <EmptyState
            size="panel"
            icon="fa-regular fa-comment"
            title={threads.length === 0 ? 'No comments yet' : 'Nothing here'}
            description={
              threads.length === 0
                ? 'Select an element and say what should change, below: the team sees it here, pinned to the element.'
                : shown === 'mine'
                  ? 'Nothing waits on you: no open thread is assigned to you or mentions you.'
                  : 'No thread matches what is shown: try All, or another element.'
            }
          />
        )}
      </div>
      <div className="border-ui-line bg-ui-panel shrink-0 border-t p-2">
        <CommentComposer />
      </div>
    </div>
  );
};

export default Comments;
