import Button from '@plitzi/plitzi-ui/Button';
import clsx from 'clsx';
import { use, useCallback, useState } from 'react';

import HeaderMenu from '@pmodules/App/components/AppHeader/HeaderMenu';
import CopyButton from '@pmodules/App/components/CopyButton';
import { agoShort } from '@pmodules/Notifications/helpers';

import CommentsContext from '../../../../CommentsContext';

import type { ReviewLink } from '@plitzi/sdk-shared/comments';

export type ReviewLinkRowProps = {
  link: ReviewLink;
  /** Just made: drawn forward, so the person copies it. */
  fresh: boolean;
  /** Lists its threads alone, in the Threads tab. */
  onShowThreads: (linkId: string) => void;
};

/**
 * One review link: whom it is for, what is on it — its threads and their comments — who made it or when a client last
 * opened it, its address to copy, and revoking it, which asks first what becomes of its threads.
 */
const ReviewLinkRow = ({ link, fresh, onShowThreads }: ReviewLinkRowProps) => {
  const { revokeLink } = use(CommentsContext);
  const [revoking, setRevoking] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleShowThreads = useCallback(() => onShowThreads(link.id), [link.id, onShowThreads]);

  const handleAskRevoke = useCallback(() => setRevoking(true), []);

  const handleKeep = useCallback(() => setRevoking(false), []);

  const revoke = useCallback(
    async (deleteThreads: boolean) => {
      setBusy(true);
      if (!(await revokeLink(link.id, deleteThreads))) {
        setBusy(false);
      }
    },
    [link.id, revokeLink]
  );

  const handleRevokeKeep = useCallback(() => void revoke(false), [revoke]);

  const handleRevokeDelete = useCallback(() => void revoke(true), [revoke]);

  return (
    <li className={clsx('flex flex-col gap-2 px-2.5 py-2', { 'bg-primary-50 dark:bg-primary-400/10': fresh })}>
      {/* Who it is for and what to do with it on one line, what it holds under them at the row's whole width: beside the
          buttons, it was a column a word wide. */}
      <span className="flex items-center gap-2">
        <span className="text-ui-fg min-w-0 grow truncate text-xs font-medium" title={link.label}>
          {link.label}
        </span>
        {/* What it opens, said on every link: the draft, or a branch. */}
        <span
          className="border-ui-line text-ui-fg-muted shrink-0 truncate rounded-full border px-1.5 text-[11px]"
          title={
            link.branch === undefined
              ? 'Opens the draft'
              : `Opens the branch ${link.branch}. Its threads belong to the branch`
          }
        >
          {link.branch === undefined ? (
            'Draft'
          ) : (
            <>
              <i className="fa-solid fa-code-branch mr-1 text-[9px]" aria-hidden />
              {link.branch}
            </>
          )}
        </span>
        {!revoking && (
          <>
            <CopyButton value={link.url} title={`Copy the link for ${link.label}`} />
            <HeaderMenu
              id={`review-link-${link.id}-menu`}
              label={`More actions for ${link.label}’s link`}
              trigger={<i className="fa-solid fa-ellipsis" aria-hidden />}
              triggerClassName="text-ui-fg-muted hover:text-ui-fg hover:bg-ui-hover flex h-6 w-6 cursor-pointer items-center justify-center rounded"
              align="end"
              sections={[
                ...(link.threads > 0
                  ? [
                      {
                        items: [
                          {
                            id: `review-link-${link.id}-threads`,
                            label: 'Show its threads',
                            detail: 'Only this link’s, in Threads',
                            icon: 'fa-regular fa-comments',
                            onSelect: handleShowThreads
                          }
                        ]
                      }
                    ]
                  : []),
                {
                  items: [
                    {
                      id: `review-link-${link.id}-revoke`,
                      label: 'Revoke…',
                      detail: 'The link stops working',
                      icon: 'fa-solid fa-ban',
                      onSelect: handleAskRevoke
                    }
                  ]
                }
              ]}
            />
          </>
        )}
      </span>
      <span className="text-ui-fg-subtle -mt-1 flex flex-wrap gap-x-2 text-[11px]">
        {link.threads > 0 && (
          <button
            type="button"
            className="text-primary-700 dark:text-primary-300 cursor-pointer hover:underline"
            title="Open its threads in Threads"
            onClick={handleShowThreads}
          >
            {link.threads} {link.threads === 1 ? 'thread' : 'threads'} · {link.messages}{' '}
            {link.messages === 1 ? 'comment' : 'comments'} →
          </button>
        )}
        {link.threads === 0 && <span>No comments yet</span>}
        <span>
          {link.lastUsedAt
            ? `opened ${agoShort(link.lastUsedAt)} ago`
            : `by ${link.createdBy.name || 'someone'}, never opened`}
        </span>
      </span>
      {revoking && (
        <div className="flex flex-col gap-2 rounded bg-red-50 p-2 text-[11px] text-red-900 dark:bg-red-500/10 dark:text-red-200">
          <span>
            The link will no longer open {link.branch === undefined ? 'the draft' : `the branch ${link.branch}`} for{' '}
            {link.label}.
            {link.threads > 0
              ? ` Its ${String(link.threads)} ${link.threads === 1 ? 'thread' : 'threads'} can stay, for the team only, or be deleted with it.`
              : ' It has no threads yet.'}
          </span>
          <span className="flex flex-wrap justify-end gap-1">
            <Button size="xs" intent="secondary" disabled={busy} onClick={handleKeep}>
              Keep it open
            </Button>
            <Button size="xs" intent="secondary" disabled={busy} onClick={handleRevokeKeep}>
              {link.threads > 0 ? 'Revoke and keep its threads' : 'Revoke'}
            </Button>
            {link.threads > 0 && (
              <Button size="xs" intent="danger" disabled={busy} onClick={handleRevokeDelete}>
                {link.threads === 1
                  ? 'Revoke and delete its thread'
                  : `Revoke and delete its ${String(link.threads)} threads`}
              </Button>
            )}
          </span>
        </div>
      )}
    </li>
  );
};

export default ReviewLinkRow;
