import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback } from 'react';

import CommentsContext from '../../../../CommentsContext';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadSharingProps = { thread: CommentThread };

/**
 * Who reads a thread — the team, or the client too on review links — and, for one a guest wrote in, that agents do not
 * see it until someone of the team approves it.
 */
const ThreadSharing = ({ thread }: ThreadSharingProps) => {
  const { setVisibility, approve, canModerate } = use(CommentsContext);
  const shared = thread.visibility === 'shared';
  const byGuest = thread.messages.some(message => message.guest);

  const handleVisibility = useCallback(
    () => void setVisibility(thread.id, shared ? 'team' : 'shared'),
    [setVisibility, shared, thread.id]
  );

  const handleApprove = useCallback(() => void approve(thread.id), [approve, thread.id]);

  return (
    <>
      {thread.approval === 'pending' && (
        <span className="flex w-full items-center gap-2 rounded bg-amber-100 px-2 py-1.5 text-[11px] text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
          <span className="min-w-0 grow">
            {canModerate
              ? 'A guest wrote here: agents do not see it until you approve it.'
              : 'A guest wrote here: agents do not see it until someone who moderates the comments approves it.'}
          </span>
          {canModerate && (
            <Button size="xs" intent="secondary" onClick={handleApprove}>
              Approve for agents
            </Button>
          )}
        </span>
      )}
      <button
        type="button"
        className={clsx('rounded px-1.5 py-0.5 text-[11px]', {
          'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300': shared,
          'bg-ui-raised text-ui-fg-muted hover:text-ui-fg': !shared,
          'cursor-default': shared && byGuest,
          'cursor-pointer': !(shared && byGuest)
        })}
        disabled={shared && byGuest}
        title={
          shared && byGuest
            ? 'A guest wrote here: it stays shared with them'
            : shared
              ? 'Keep it for the team: the client no longer sees it on review links'
              : 'Share it with the client: they see it on review links'
        }
        onClick={handleVisibility}
      >
        <i className={clsx('mr-1', shared ? 'fa-solid fa-user-group' : 'fa-solid fa-lock')} aria-hidden />
        {shared ? 'Shared with client' : 'Team only'}
      </button>
    </>
  );
};

export default ThreadSharing;
