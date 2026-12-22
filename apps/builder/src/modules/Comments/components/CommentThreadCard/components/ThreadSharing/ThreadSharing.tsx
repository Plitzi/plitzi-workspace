import Button from '@plitzi/plitzi-ui/Button';
import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import CommentsContext from '../../../../CommentsContext';
import ShareConfirm from '../ShareConfirm';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadSharingProps = { thread: CommentThread };

/**
 * Who reads a thread — the team, or the client of one review link too, picked among the space's links — and, for one a
 * guest wrote in, that it stays on their link and that agents do not see it until someone of the team approves it.
 */
const ThreadSharing = ({ thread }: ThreadSharingProps) => {
  const { setVisibility, approve, canModerate, links } = use(CommentsContext);
  const shared = thread.visibility === 'shared';
  const byGuest = thread.messages.some(message => message.guest);
  const onLink = links.find(link => link.id === thread.linkId);
  const linkName = onLink?.label ?? 'a revoked link';
  // The link picked to share with: asked about first — what the team wrote before stays internal, or is shown.
  const [sharing, setSharing] = useState<string | undefined>();
  const picked = links.find(link => link.id === sharing);

  const handleTeam = useCallback(() => void setVisibility(thread.id, 'team'), [setVisibility, thread.id]);

  const handleShare = useCallback((linkId: string) => setSharing(linkId || undefined), []);

  const handleShareDone = useCallback(() => setSharing(undefined), []);

  const handleApprove = useCallback(() => void approve(thread.id), [approve, thread.id]);

  return (
    <>
      {thread.approval === 'pending' && (
        <span className="flex w-full items-center gap-2 rounded bg-amber-100 px-2 py-1.5 text-[11px] text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
          <span className="min-w-0 grow">
            {canModerate
              ? 'A guest wrote here. Agents will not see it until you approve it.'
              : 'A guest wrote here. Agents will not see it until someone who moderates comments approves it.'}
          </span>
          {canModerate && (
            <Button
              size="xs"
              intent="secondary"
              className="shrink-0 whitespace-nowrap"
              title="Approve it so that agents can see it"
              onClick={handleApprove}
            >
              Approve
            </Button>
          )}
        </span>
      )}
      {shared && (
        <button
          type="button"
          className={clsx(
            'inline-flex max-w-full min-w-0 items-center gap-1 rounded bg-sky-100 px-1.5 py-0.5 text-[11px] text-sky-800 dark:bg-sky-500/15 dark:text-sky-300',
            { 'cursor-default': byGuest, 'cursor-pointer hover:underline': !byGuest }
          )}
          disabled={byGuest}
          title={
            byGuest
              ? `A guest wrote this from ${linkName}. It stays on their link`
              : `Keep it for the team only. ${linkName} will no longer see it`
          }
          onClick={handleTeam}
        >
          <i className="fa-solid fa-user-group shrink-0" aria-hidden />
          <span className="truncate">Shared with {linkName}</span>
        </button>
      )}
      {!shared && (
        <span className="bg-ui-raised text-ui-fg-muted inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px]">
          <i className="fa-solid fa-lock" aria-hidden />
          Team only
        </span>
      )}
      {!shared && picked && (
        <ShareConfirm thread={thread} linkId={picked.id} label={picked.label} onDone={handleShareDone} />
      )}
      {!shared && !picked && links.length > 0 && (
        <Select size="xs" aria-label="Share with a client" value="" className="min-w-0" onChange={handleShare}>
          <option value="">Share with…</option>
          {links.map(link => (
            <option key={link.id} value={link.id}>
              {link.label}
            </option>
          ))}
        </Select>
      )}
    </>
  );
};

export default ThreadSharing;
