import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import CommentsContext from '../../../../CommentsContext';
import { statusSetterOf } from '../../../../helpers';
import MentionTextArea from '../../../MentionTextArea';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadActionsProps = { thread: CommentThread };

/**
 * What the reader does with a thread, at its foot — the same a person and an agent may: answer it, take it on (In
 * progress), say the work is done (Addressed), resolve or reopen it. Addressed, it says who says so in one line, with
 * confirming it or sending it back; resolved, it only reopens.
 */
const ThreadActions = ({ thread }: ThreadActionsProps) => {
  const { reply, setStatus, links } = use(CommentsContext);
  const [answer, setAnswer] = useState('');
  const [sending, setSending] = useState(false);
  // On a thread shared with a client: whom the reply is for — them, or the team alone as an internal note.
  const [internal, setInternal] = useState(false);
  const shared = thread.visibility === 'shared';
  const client = links.find(link => link.id === thread.linkId)?.label ?? 'the client';
  const asNote = shared && internal;
  const { status } = thread;
  const working = status === 'open' || status === 'in-progress';

  const handleAnswer = useCallback((value: string) => setAnswer(value), []);

  const handleReply = useCallback(async () => {
    setSending(true);
    if (await reply(thread.id, answer, asNote)) {
      setAnswer('');
    }

    setSending(false);
  }, [answer, asNote, reply, thread.id]);

  const handleToClient = useCallback(() => setInternal(false), []);

  const handleToTeam = useCallback(() => setInternal(true), []);

  const handleClaim = useCallback(() => void setStatus(thread.id, 'in-progress'), [setStatus, thread.id]);

  const handleDone = useCallback(() => void setStatus(thread.id, 'addressed'), [setStatus, thread.id]);

  const handleResolve = useCallback(() => void setStatus(thread.id, 'resolved'), [setStatus, thread.id]);

  const handleReopen = useCallback(() => void setStatus(thread.id, 'open'), [setStatus, thread.id]);

  return (
    <div className="border-ui-line flex flex-col gap-2 border-t pt-2.5">
      {status === 'addressed' && (
        <div className="bg-primary-50 text-primary-700 dark:bg-primary-400/10 dark:text-primary-300 flex flex-wrap items-center gap-2 rounded px-2 py-1.5 text-[11px]">
          <i className="fa-solid fa-circle-check" aria-hidden />
          <span className="min-w-0 grow">{statusSetterOf(thread)} says it’s done</span>
          <Button size="xs" intent="secondary" title="Something is still missing. Reopen it" onClick={handleReopen}>
            Not yet
          </Button>
          <Button size="xs" iconPlacement="before" title="The work is done. Resolve the thread" onClick={handleResolve}>
            <Button.Icon icon="fa-solid fa-check" />
            Confirm it’s done
          </Button>
        </div>
      )}
      {status === 'in-progress' && (
        <span className="text-ui-fg-subtle flex items-center gap-1.5 text-[11px]">
          <i className="fa-solid fa-person-digging" aria-hidden />
          {statusSetterOf(thread)} is on it
        </span>
      )}
      {status !== 'resolved' && shared && (
        <div
          role="radiogroup"
          aria-label="Who can read the reply"
          className="bg-ui-raised grid grid-cols-2 gap-1 rounded-md p-0.5"
        >
          <button
            type="button"
            role="radio"
            aria-checked={!internal}
            className={clsx(
              'flex cursor-pointer items-center justify-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium',
              {
                'bg-ui-panel text-ui-fg shadow-sm': !internal,
                'text-ui-fg-subtle hover:text-ui-fg': internal
              }
            )}
            onClick={handleToClient}
          >
            <i className="fa-solid fa-user-group text-[10px]" aria-hidden />
            <span className="truncate">Reply to {client}</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={internal}
            className={clsx(
              'flex cursor-pointer items-center justify-center gap-1.5 rounded px-2 py-1 text-[11px] font-medium',
              {
                'bg-amber-100 text-amber-900 shadow-sm dark:bg-amber-500/20 dark:text-amber-200': internal,
                'text-ui-fg-subtle hover:text-ui-fg': !internal
              }
            )}
            onClick={handleToTeam}
          >
            <i className="fa-solid fa-lock text-[10px]" aria-hidden />
            Internal note
          </button>
        </div>
      )}
      {status !== 'resolved' && (
        <MentionTextArea
          rows={2}
          {...(asNote ? { tone: 'note' as const } : {})}
          placeholder={
            asNote
              ? 'Internal note: only the team can read it'
              : shared
                ? `Reply: ${client} will read it on their review link`
                : 'Reply. Type @ to mention someone'
          }
          aria-label="Reply"
          value={answer}
          onChange={handleAnswer}
        />
      )}
      <span className="flex flex-wrap items-center gap-1">
        {status === 'open' && (
          <Button
            size="xs"
            intent="secondary"
            title="Mark it as in progress, so others know you are working on it"
            onClick={handleClaim}
          >
            I’m on it
          </Button>
        )}
        {working && (
          <Button
            size="xs"
            intent="secondary"
            title="The work is done. The person who opened the thread confirms it"
            onClick={handleDone}
          >
            Mark it done
          </Button>
        )}
        {/* Its word alone: with its check, the steps and Reply took 304 px of a popover's 294, Reply a line of its own. */}
        {working && (
          <Button size="xs" intent="secondary" onClick={handleResolve}>
            Resolve
          </Button>
        )}
        {status === 'resolved' && (
          <Button size="xs" intent="secondary" iconPlacement="before" onClick={handleReopen}>
            <Button.Icon icon="fa-solid fa-rotate-left" />
            Reopen
          </Button>
        )}
        {status !== 'resolved' && (
          <Button
            size="xs"
            iconPlacement="before"
            className="ml-auto"
            title={asNote ? 'Add it as an internal note that only the team can read' : undefined}
            disabled={sending || !answer.trim()}
            onClick={handleReply}
          >
            {/* One word either way: "Add internal note" took a line of its own beside the thread's steps. */}
            {asNote && <Button.Icon icon="fa-solid fa-lock" />}
            {asNote ? 'Note' : 'Reply'}
          </Button>
        )}
      </span>
    </div>
  );
};

export default ThreadActions;
