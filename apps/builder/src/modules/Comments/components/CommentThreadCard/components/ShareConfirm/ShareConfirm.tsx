import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import { use, useCallback, useState } from 'react';

import CommentsContext from '../../../../CommentsContext';

import type { CommentThread } from '@plitzi/sdk-shared/comments';
import type { ChangeEvent } from 'react';

export type ShareConfirmProps = {
  thread: CommentThread;
  linkId: string;
  /** Whom the link is for: who will read the thread. */
  label: string;
  onDone: () => void;
};

type Earlier = 'keep' | 'show' | 'choose';

/**
 * Sharing a thread the team kept, asked before it is done: its client reads it on their review link, so what the team
 * said before is kept as internal notes (the default), shown to them, or chosen message by message.
 */
const ShareConfirm = ({ thread, linkId, label, onDone }: ShareConfirmProps) => {
  const { setVisibility } = use(CommentsContext);
  const [earlier, setEarlier] = useState<Earlier>('keep');
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const team = thread.messages.filter(message => !message.guest);
  const count = team.length;

  const handleEarlier = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;
    setEarlier(value === 'show' || value === 'choose' ? value : 'keep');
  }, []);

  const handlePick = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = event.target;
    setShown(set => {
      const next = new Set(set);
      if (checked) {
        next.add(value);
      } else {
        next.delete(value);
      }

      return next;
    });
  }, []);

  const handleShare = useCallback(async () => {
    const internal = team
      .filter(message => earlier === 'keep' || (earlier === 'choose' && !shown.has(message.id)))
      .map(message => message.id);
    setBusy(true);
    if (await setVisibility(thread.id, 'shared', linkId, internal)) {
      onDone();
    } else {
      setBusy(false);
    }
  }, [earlier, linkId, onDone, setVisibility, shown, team, thread.id]);

  const handleShareClick = useCallback(() => void handleShare(), [handleShare]);

  const name = `share-${thread.id}`;

  return (
    <div className="flex w-full flex-col gap-2 rounded-md border border-sky-300 bg-sky-50 p-2.5 text-[11px] text-sky-950 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-100">
      <span className="text-xs font-semibold">Share with {label}?</span>
      <span>
        {label} will read this thread on their review link. What the team wrote before — {count}{' '}
        {count === 1 ? 'message' : 'messages'}:
      </span>
      <label className="flex cursor-pointer items-start gap-2">
        <input type="radio" name={name} value="keep" checked={earlier === 'keep'} onChange={handleEarlier} />
        <span>
          <b>Keep {count === 1 ? 'it' : 'them'} internal</b> — only the team reads {count === 1 ? 'it' : 'them'}.{' '}
          {label} sees the thread once you reply to them.
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2">
        <input type="radio" name={name} value="show" checked={earlier === 'show'} onChange={handleEarlier} />
        <span>
          <b>
            Show {count === 1 ? 'it' : 'them all'} to {label}
          </b>
        </span>
      </label>
      {count > 1 && (
        <label className="flex cursor-pointer items-start gap-2">
          <input type="radio" name={name} value="choose" checked={earlier === 'choose'} onChange={handleEarlier} />
          <span>
            <b>Choose which</b> {label} reads
          </span>
        </label>
      )}
      {earlier === 'choose' && (
        <ul className="border-ui-line bg-ui-panel text-ui-fg flex flex-col gap-1 rounded border p-1.5">
          {team.map(message => (
            <li key={message.id}>
              <Checkbox
                size="xs"
                value={message.id}
                checked={shown.has(message.id)}
                label={
                  <span className="ml-1 min-w-0 font-normal">
                    <b>{message.author.name || 'Someone'}:</b>{' '}
                    <span className="text-ui-fg-muted">
                      {message.body.length > 80 ? `${message.body.slice(0, 80)}…` : message.body}
                    </span>
                  </span>
                }
                onChange={handlePick}
              />
            </li>
          ))}
        </ul>
      )}
      <span className="flex justify-end gap-1">
        <Button size="xs" intent="secondary" disabled={busy} onClick={onDone}>
          Cancel
        </Button>
        <Button size="xs" disabled={busy} onClick={handleShareClick}>
          {`Share with ${label}`}
        </Button>
      </span>
    </div>
  );
};

export default ShareConfirm;
