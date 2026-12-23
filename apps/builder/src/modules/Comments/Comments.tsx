import clsx from 'clsx';
import { use, useCallback, useEffect, useMemo, useState } from 'react';

import { isCommentPending } from '@plitzi/sdk-shared/comments';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import { NotOnBranch } from '@pmodules/Branches';
import InboxContext from '@pmodules/Notifications/InboxContext';
import { pageNameOf } from '@pmodules/Reviews/helpers';

import CommentsContext from './CommentsContext';
import CommentComposer from './components/CommentComposer';
import CommentSettings from './components/CommentSettings';
import PlanNotice from './components/PlanNotice';
import ReviewLinks from './components/ReviewLinks';
import ThreadDetail from './components/ThreadDetail';
import ThreadRow from './components/ThreadRow';
import ThreadSource from './components/ThreadSource';
import TidyUp from './components/TidyUp';
import {
  COMMENTS_SHOWN,
  COMMENTS_VIEWS,
  elementOf,
  isForViewer,
  isFromSource,
  shownThreads,
  threadsByPage
} from './helpers';

import type { CommentsShown, CommentsSource, CommentsView } from './helpers';

/**
 * The space's comments, in the builder's sidebar, in three tabs: the threads — a new comment at the top, then the
 * threads narrowed by what they wait for, under the page each is on, each opened whole — the review links a client
 * comments from, and how the comments show and are kept. A pin on the canvas opens its thread.
 */
const Comments = () => {
  const [[elementSelected, flat, components]] = useBuilderStore([
    'elementSelected',
    'schema.flat',
    'schema.components'
  ]);
  const { threads, viewer, links, waitingForYou, loading, failed, focus, share, writable, plan } = use(CommentsContext);
  const [view, setView] = useState<CommentsView>('threads');
  const [composing, setComposing] = useState(false);
  const [shown, setShown] = useState<CommentsShown>('pending');
  const [onlySelected, setOnlySelected] = useState(false);
  // The elements a gathered pin stands for, until the person shows them all again.
  const [onlyIds, setOnlyIds] = useState<string[] | undefined>();
  // Where the listed threads come from: everyone, the team, or one review link — what Review links opens a link with.
  const [source, setSource] = useState<CommentsSource>('all');
  const [openId, setOpenId] = useState<string | undefined>();

  // A pin or a new comment brings its thread forward: opened whole, whatever the filters were. Answered once per
  // request, as it arrives: the threads moving afterwards must not undo what the person chose.
  const [answered, setAnswered] = useState<typeof focus>();
  if (focus !== answered) {
    setAnswered(focus);
    if (focus) {
      setView('threads');
      const thread = threads.find(each => each.id === focus.threadId);
      setShown(thread?.status === 'resolved' ? 'all' : 'pending');
      setOnlySelected(focus.elementId !== undefined);
      setOnlyIds(focus.elementIds);
      setOpenId(focus.elementIds && focus.elementIds.length > 1 ? undefined : focus.threadId);
    }
  }

  // A client link asked for from outside — a branch's card — opens Review links, on a link to what it asked.
  const [shared, setShared] = useState<typeof share>();
  if (share !== shared) {
    setShared(share);
    if (share) {
      setView('links');
    }
  }

  // A link revoked while it narrowed the list leaves nothing to narrow to: everyone's again.
  const from: CommentsSource =
    source === 'all' || source === 'team' || links.some(link => link.id === source) ? source : 'all';

  const listed = useMemo(
    () =>
      shownThreads(threads, shown, onlySelected && elementSelected ? elementSelected : undefined, viewer).filter(
        thread => (!onlyIds || onlyIds.includes(thread.elementId)) && isFromSource(thread, from)
      ),
    [elementSelected, from, onlyIds, onlySelected, shown, threads, viewer]
  );

  const sections = useMemo(() => threadsByPage(listed, pageId => pageNameOf(flat, pageId)), [flat, listed]);

  // Each filter says how many it holds that still wait: the reader's first, where the header's count leads.
  const filters = useMemo(() => {
    const pending = threads.filter(thread => isCommentPending(thread.status)).length;

    return COMMENTS_SHOWN.map(option => ({
      ...option,
      ...(option.value === 'mine' ? { count: waitingForYou, attention: waitingForYou > 0 } : {}),
      ...(option.value === 'pending' ? { count: pending } : {})
    }));
  }, [threads, waitingForYou]);

  const tabs = useMemo(
    () =>
      COMMENTS_VIEWS.map(option => ({
        id: option.id,
        label: option.label,
        icon: option.icon,
        ...(option.id === 'threads' && waitingForYou > 0
          ? {
              mark: (
                <span
                  title={`${String(waitingForYou)} waiting for you`}
                  className="bg-primary-600 min-w-4 rounded-full px-1 text-center text-[11px] leading-4 font-semibold text-white"
                >
                  {waitingForYou}
                </span>
              )
            }
          : {})
      })),
    [waitingForYou]
  );

  const opened = openId ? threads.find(thread => thread.id === openId) : undefined;
  const openedId = opened?.id;
  const { markReadAbout } = use(InboxContext);

  // A thread opened is read: the notices about it leave the bell, as if opened from the inbox.
  useEffect(() => {
    if (openedId) {
      markReadAbout({ threadIds: [openedId] });
    }
  }, [markReadAbout, openedId]);

  const handleOnlySelected = useCallback(() => setOnlySelected(only => !only), []);

  const handleShowAll = useCallback(() => setOnlyIds(undefined), []);

  const handleShowLink = useCallback((linkId: string) => {
    setSource(linkId);
    setShown('all');
    setView('threads');
  }, []);

  const handleOpen = useCallback((threadId: string) => setOpenId(threadId), []);

  const handleBack = useCallback(() => setOpenId(undefined), []);

  const handleCompose = useCallback(() => setComposing(true), []);

  const handleCloseComposer = useCallback(() => setComposing(false), []);

  if (opened) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <ThreadDetail thread={opened} onBack={handleBack} />
      </div>
    );
  }

  const selected = elementSelected ? elementOf({ flat, components }, elementSelected) : undefined;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 px-3 pt-3">
        <ViewTabs label="Show" size="xs" tabs={tabs} selected={view} onSelect={setView} />
      </div>
      {view === 'threads' && (
        <div className="flex min-h-0 grow flex-col overflow-y-auto">
          <div className="flex shrink-0 flex-col gap-2 px-3 pt-2 pb-3">
            {composing && writable && <CommentComposer onClose={handleCloseComposer} />}
            {!composing && writable && <PanelToolbar action={{ label: 'New comment', onClick: handleCompose }} />}
            {!writable && plan && <PlanNotice what="Comments" tool={plan.comments} workspacePlan="Team" />}
            <FilterChips label="Show" options={filters} value={shown} onChange={setShown} />
            {links.length > 0 && <ThreadSource links={links} value={from} onChange={setSource} />}
            {selected && (
              <button
                type="button"
                aria-pressed={onlySelected}
                className={clsx(
                  'flex min-w-0 cursor-pointer items-center gap-1.5 self-start rounded-full border px-2.5 py-1 text-[11px]',
                  {
                    'border-primary-300 bg-primary-50 text-primary-700 dark:border-primary-400/40 dark:bg-primary-400/15 dark:text-primary-200':
                      onlySelected,
                    'border-ui-line-strong text-ui-fg-muted hover:text-ui-fg': !onlySelected
                  }
                )}
                onClick={handleOnlySelected}
              >
                <i className="fa-solid fa-crosshairs text-[9px]" aria-hidden />
                <span className="truncate">Only on “{selected.definition.label || selected.id}”</span>
              </button>
            )}
            {onlyIds && (
              <span className="text-ui-fg-muted flex items-center gap-2 text-[11px]">
                <span className="grow">Threads on {String(onlyIds.length)} elements close together</span>
                <button
                  type="button"
                  className="text-ui-fg-subtle hover:text-ui-fg cursor-pointer"
                  onClick={handleShowAll}
                >
                  Show all
                </button>
              </span>
            )}
            {writable && <TidyUp />}
          </div>
          {sections.map(section => (
            <section key={section.pageId} aria-label={section.name} className="border-ui-line border-t">
              <h3 className="text-ui-fg-subtle flex items-center gap-1.5 px-3 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide uppercase">
                <i className="fa-regular fa-file text-[9px]" aria-hidden />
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
                      // A sketch's object is no element of the space: never said removed for that.
                      removed={!element && thread.sketchId === undefined}
                      forYou={isCommentPending(thread.status) && isForViewer(thread, viewer)}
                      onLink={links.find(link => link.id === thread.linkId)?.label}
                      onOpen={handleOpen}
                    />
                  );
                })}
              </ul>
            </section>
          ))}
          {failed && <p className="p-3 text-xs text-red-600 dark:text-red-400">The comments could not be loaded.</p>}
          {!failed && loading && <p className="text-ui-fg-subtle p-3 text-xs">Loading…</p>}
          {!failed && !loading && listed.length === 0 && (
            <EmptyState
              size="panel"
              icon="fa-regular fa-comment"
              title={threads.length === 0 ? 'No comments yet' : 'Nothing here'}
              description={
                threads.length === 0
                  ? 'Press New comment and pick an element. The team will see your comment here, pinned to that element.'
                  : shown === 'mine'
                    ? 'Nothing is waiting for you. No open thread is assigned to you or mentions you.'
                    : 'No threads match. Try All, or another element.'
              }
            />
          )}
        </div>
      )}
      {view === 'links' && (
        <div className="flex min-h-0 grow flex-col overflow-y-auto">
          <ReviewLinks onShowThreads={handleShowLink} />
        </div>
      )}
      {view === 'settings' && (
        <div className="flex min-h-0 grow flex-col overflow-y-auto">
          <NotOnBranch what="Comment settings">
            <CommentSettings />
          </NotOnBranch>
        </div>
      )}
    </div>
  );
};

export default Comments;
