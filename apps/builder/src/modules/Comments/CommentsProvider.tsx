import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { COMMENT_DELETE_AFTER_DEFAULT } from '@plitzi/sdk-shared/comments';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import InboxContext from '@pmodules/Notifications/InboxContext';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import CommentsContext from './CommentsContext';
import {
  isPinsMode,
  isPinsQuiet,
  pendingByElement,
  pinsByElement,
  quietMs,
  refusalOf,
  threadAsked,
  mentionsOfViewer,
  unreadMentionsOf,
  waitingForViewer,
  withoutThread,
  withThread
} from './helpers';

import type { CommentsContextValue, CommentsFocus, CommentsShare } from './CommentsContext';
import type { PinsMode, PinsQuiet } from './helpers';
import type {
  CommentContext,
  CommentDeleteAfterDays,
  CommentPerson,
  CommentSettings,
  CommentStatus,
  CommentThread,
  CommentVisibility,
  ReviewLink
} from '@plitzi/sdk-shared/comments';
import type { TSpaceComments } from '@plitzi/sdk-shared/network';
import type { ReactNode } from 'react';

export type CommentsProviderProps = { children: ReactNode };

/**
 * The space's comments for the whole builder — the panel, the pins on the canvas, the layers tree: read once, kept as
 * the other editors change them (`SPACE_COMMENT_UPDATED`, `SPACE_COMMENT_REMOVED`), and written through the server,
 * whose answer is put in place here since the channel does not tell the editor that asked.
 */
const CommentsProvider = ({ children }: CommentsProviderProps) => {
  const { query, mutate, subscriptionManager, webId } = useBuilderNetwork();
  const { items: inbox, refresh: refreshInbox } = use(InboxContext);
  const { addToast } = useToast();
  const [threads, setThreads] = useState<CommentThread[]>([]);
  const [viewerId, setViewerId] = useState<number | null>(null);
  const [people, setPeople] = useState<CommentPerson[]>([]);
  const [plan, setPlan] = useState<TSpaceComments['plan'] | undefined>();
  const [settings, setSettings] = useState<CommentSettings>({ deleteAfterDays: COMMENT_DELETE_AFTER_DEFAULT });
  const { may } = useSpaceAccess();
  const canModerate = may('spaceComments');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [focus, setFocus] = useState<CommentsFocus | undefined>();
  const [share, setShare] = useState<CommentsShare | undefined>();
  const [popover, setPopover] = useState<string | undefined>();
  const [links, setLinks] = useState<ReviewLink[]>([]);
  const [linksAsked, setLinksAsked] = useState(0);
  const [linksFailed, setLinksFailed] = useState(false);

  const openPopover = useCallback((elementId: string) => setPopover(elementId), []);

  const closePopover = useCallback(() => setPopover(undefined), []);
  const [storedMode, setPinsMode] = useStorage<PinsMode>('builder-state.comments.pins', 'all');
  const pinsMode = isPinsMode(storedMode) ? storedMode : 'all';
  const [storedQuiet, setPinsQuiet] = useStorage<PinsQuiet>('builder-state.comments.pinsQuiet', 'twoWeeks');
  const pinsQuiet = isPinsQuiet(storedQuiet) ? storedQuiet : 'twoWeeks';
  // Read once as the builder opens: a pin crossing its quiet line while it is open leaves at the next one.
  const [openedAt] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    void query('SpaceComments', {}, 'network-only', true).then(answer => {
      if (!live) {
        return;
      }

      setLoading(false);
      if (!answer.result) {
        setFailed(true);

        return;
      }

      setThreads(answer.result.SpaceComments.threads);
      setViewerId(answer.result.SpaceComments.viewerId);
      setPeople(answer.result.SpaceComments.people);
      setPlan(answer.result.SpaceComments.plan);
      setSettings(answer.result.SpaceComments.settings);
      // A mail's link opens the builder on its thread (`?thread=<id>`): brought forward once, as the threads arrive.
      const asked = threadAsked(window.location.search);
      if (asked) {
        setFocus(previous => ({ threadId: asked, count: (previous?.count ?? 0) + 1 }));
      }
    });

    return () => {
      live = false;
    };
  }, [query]);

  useEffect(() => {
    const offUpdated = subscriptionManager.subscribe('SPACE_COMMENT_UPDATED', ({ thread }) =>
      setThreads(list => withThread(list, thread))
    );
    const offRemoved = subscriptionManager.subscribe('SPACE_COMMENT_REMOVED', ({ threadId }) =>
      setThreads(list => withoutThread(list, threadId))
    );

    return () => {
      offUpdated();
      offRemoved();
    };
  }, [subscriptionManager]);

  const refused = useCallback(
    (error: unknown, fallback: string) =>
      addToast(refusalOf(error) ?? fallback, { appeareance: 'error', autoDismiss: true, placement: 'top-right' }),
    [addToast]
  );

  const focusOn = useCallback(
    (target: { threadId?: string; elementId?: string; elementIds?: string[] }) =>
      setFocus(previous => ({ ...target, count: (previous?.count ?? 0) + 1 })),
    []
  );

  const open = useCallback(
    async (elementId: string, context: CommentContext, body: string, sketch?: { sketchId: string; pageId: string }) => {
      const answer = await mutate('SpaceCommentCreate', { elementId, context, body, ...sketch }, true);
      if (!answer.result) {
        refused(answer.error, 'The comment could not be saved.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));
      focusOn({ threadId: thread.id });

      return true;
    },
    [focusOn, mutate, refused]
  );

  const reply = useCallback(
    async (threadId: string, body: string, internal = false) => {
      const answer = await mutate('SpaceCommentReply', { threadId, body, ...(internal ? { internal } : {}) }, true);
      if (!answer.result) {
        refused(answer.error, 'The reply could not be saved.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));

      return true;
    },
    [mutate, refused]
  );

  const followSketchPage = useCallback(
    async (page: { sketchId: string; pageId: string; spacePageId: string; elements: Record<string, string> }) => {
      const answer = await mutate('SpaceCommentFollowSketchPage', page, true);
      if (!answer.result) {
        refused(answer.error, 'The sketch’s threads could not follow the page.');

        return undefined;
      }

      const moved = answer.result;
      setThreads(list => moved.reduce(withThread, list));

      return moved.length;
    },
    [mutate, refused]
  );

  const setStatus = useCallback(
    async (threadId: string, status: CommentStatus) => {
      const answer = await mutate('SpaceCommentSetStatus', { threadId, status }, true);
      if (!answer.result) {
        refused(answer.error, 'The thread could not be changed.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));

      return true;
    },
    [mutate, refused]
  );

  const edit = useCallback(
    async (threadId: string, messageId: string, body: string) => {
      const answer = await mutate('SpaceCommentEditMessage', { threadId, messageId, body }, true);
      if (!answer.result) {
        refused(answer.error, 'The message could not be changed.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));

      return true;
    },
    [mutate, refused]
  );

  const remove = useCallback(
    async (threadId: string, messageId: string) => {
      const answer = await mutate('SpaceCommentDeleteMessage', { threadId, messageId }, true);
      if (!answer.result) {
        refused(answer.error, 'The message could not be removed.');

        return false;
      }

      const { thread } = answer.result;
      setThreads(list => (thread ? withThread(list, thread) : withoutThread(list, threadId)));

      return true;
    },
    [mutate, refused]
  );

  const assign = useCallback(
    async (threadId: string, userId: number | null) => {
      const answer = await mutate('SpaceCommentAssign', { threadId, userId }, true);
      if (!answer.result) {
        refused(answer.error, 'The thread could not be assigned.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));

      return true;
    },
    [mutate, refused]
  );

  const setMessageInternal = useCallback(
    async (threadId: string, messageId: string, internal: boolean) => {
      const answer = await mutate('SpaceCommentSetMessageInternal', { threadId, messageId, internal }, true);
      if (!answer.result) {
        refused(answer.error, 'The message could not be changed.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));

      return true;
    },
    [mutate, refused]
  );

  // The links are read as the builder opens and whenever asked again: their counts move with what their clients write.
  useEffect(() => {
    let live = true;
    void query('SpaceReviewLinks', {}, 'network-only', true).then(answer => {
      if (!live) {
        return;
      }

      setLinksFailed(!answer.result);
      if (answer.result) {
        setLinks(answer.result.SpaceReviewLinks);
      }
    });

    return () => {
      live = false;
    };
  }, [linksAsked, query]);

  const refreshLinks = useCallback(() => setLinksAsked(count => count + 1), []);

  const makeLink = useCallback(
    async (label: string, branch?: string) => {
      const answer = await mutate('SpaceReviewLinkCreate', branch === undefined ? { label } : { label, branch }, true);
      if (!answer.result) {
        refused(answer.error, 'The review link could not be created.');

        return undefined;
      }

      const link = answer.result;
      setLinks(list => [link, ...list]);

      return link;
    },
    [mutate, refused]
  );

  const revokeLink = useCallback(
    async (id: string, deleteThreads: boolean) => {
      const answer = await mutate('SpaceReviewLinkRevoke', { id, deleteThreads }, true);
      if (!answer.result) {
        refused(answer.error, 'The review link could not be revoked.');

        return false;
      }

      const { threadsDeleted, threadsKept } = answer.result;
      setLinks(list => list.filter(link => link.id !== id));
      // Its threads left the link: deleted, or kept for the team — read again as the server left them.
      if (threadsDeleted > 0 || threadsKept > 0) {
        const read = await query('SpaceComments', {}, 'network-only', true);
        if (read.result) {
          setThreads(read.result.SpaceComments.threads);
        }
      }

      addToast(
        threadsDeleted > 0
          ? `Link revoked, and its ${String(threadsDeleted)} ${threadsDeleted === 1 ? 'thread' : 'threads'} deleted`
          : threadsKept > 0
            ? `Link revoked: its ${String(threadsKept)} ${threadsKept === 1 ? 'thread is' : 'threads are'} kept for the team only`
            : 'Link revoked',
        { appeareance: 'success', autoDismiss: true, placement: 'top-right' }
      );

      return true;
    },
    [addToast, mutate, query, refused]
  );

  const setVisibility = useCallback(
    async (threadId: string, visibility: CommentVisibility, linkId?: string, internal?: readonly string[]) => {
      const answer = await mutate(
        'SpaceCommentSetVisibility',
        { threadId, visibility, ...(linkId ? { linkId } : {}), ...(internal ? { internal } : {}) },
        true
      );
      if (!answer.result) {
        refused(answer.error, 'The thread could not be shared.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));

      return true;
    },
    [mutate, refused]
  );

  const approve = useCallback(
    async (threadId: string) => {
      const answer = await mutate('SpaceCommentApprove', { threadId }, true);
      if (!answer.result) {
        refused(answer.error, 'The thread could not be approved.');

        return false;
      }

      const thread = answer.result;
      setThreads(list => withThread(list, thread));

      return true;
    },
    [mutate, refused]
  );

  const replaceThread = useCallback((thread: CommentThread) => setThreads(list => withThread(list, thread)), []);

  const deleteThread = useCallback(
    async (threadId: string) => {
      const answer = await mutate('SpaceCommentDeleteThread', { threadId }, true);
      if (!answer.result) {
        refused(answer.error, 'The thread could not be deleted.');

        return false;
      }

      setThreads(list => withoutThread(list, threadId));

      return true;
    },
    [mutate, refused]
  );

  const setDeleteAfter = useCallback(
    async (deleteAfterDays: CommentDeleteAfterDays) => {
      const answer = await mutate('SpaceCommentSetSettings', { deleteAfterDays }, true);
      if (!answer.result) {
        refused(answer.error, 'The setting could not be saved.');

        return false;
      }

      setSettings(answer.result);

      return true;
    },
    [mutate, refused]
  );

  const writable = plan?.comments.included ?? true;

  const pending = useMemo(() => pendingByElement(threads), [threads]);

  const viewer = useMemo(
    () => ({ userId: viewerId, unreadMentions: unreadMentionsOf(inbox, webId) }),
    [inbox, viewerId, webId]
  );

  // A thread that names the reader live is in the panel before its notice is in the inbox: read the inbox again, so
  // the mention waits on them as soon as it is there.
  const mentions = useMemo(() => mentionsOfViewer(threads, viewerId), [threads, viewerId]);
  const mentionsSeen = useRef(mentions);
  useEffect(() => {
    if (mentions > mentionsSeen.current) {
      void refreshInbox();
    }

    mentionsSeen.current = mentions;
  }, [mentions, refreshInbox]);

  const waitingForYou = useMemo(() => waitingForViewer(threads, viewer), [threads, viewer]);

  const shareLink = useCallback(
    (branch?: string) =>
      setShare(previous => ({ ...(branch === undefined ? {} : { branch }), count: (previous?.count ?? 0) + 1 })),
    []
  );

  const pins = useMemo(
    () => pinsByElement(threads, pinsMode, viewer, quietMs(pinsQuiet), openedAt),
    [openedAt, pinsMode, pinsQuiet, threads, viewer]
  );

  const value = useMemo<CommentsContextValue>(
    () => ({
      threads,
      viewerId,
      viewer,
      people,
      waitingForYou,
      loading,
      failed,
      pending,
      pins,
      pinsMode,
      setPinsMode,
      pinsQuiet,
      setPinsQuiet,
      ...(focus ? { focus } : {}),
      focusOn,
      ...(share ? { share } : {}),
      shareLink,
      open,
      reply,
      setStatus,
      followSketchPage,
      edit,
      remove,
      assign,
      setVisibility,
      setMessageInternal,
      links,
      linksFailed,
      refreshLinks,
      makeLink,
      revokeLink,
      approve,
      replaceThread,
      writable,
      ...(plan ? { plan } : {}),
      settings,
      canModerate,
      deleteThread,
      setDeleteAfter,
      ...(popover ? { popover } : {}),
      openPopover,
      closePopover
    }),
    [
      approve,
      closePopover,
      followSketchPage,
      openPopover,
      popover,
      canModerate,
      deleteThread,
      plan,
      setDeleteAfter,
      settings,
      writable,
      assign,
      edit,
      failed,
      focus,
      focusOn,
      links,
      linksFailed,
      loading,
      makeLink,
      open,
      pending,
      people,
      pins,
      pinsMode,
      pinsQuiet,
      remove,
      replaceThread,
      refreshLinks,
      reply,
      revokeLink,
      setPinsMode,
      setPinsQuiet,
      setMessageInternal,
      setStatus,
      setVisibility,
      share,
      shareLink,
      threads,
      viewer,
      viewerId,
      waitingForYou
    ]
  );

  return <CommentsContext value={value}>{children}</CommentsContext>;
};

export default CommentsProvider;
