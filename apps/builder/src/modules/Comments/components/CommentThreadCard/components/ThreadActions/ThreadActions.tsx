import Button from '@plitzi/plitzi-ui/Button';
import { use, useCallback, useState } from 'react';

import CommentsContext from '../../../../CommentsContext';
import MentionTextArea from '../../../MentionTextArea';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

export type ThreadActionsProps = { thread: CommentThread };

/**
 * What the reader does with a thread, at its foot: answer it, and resolve or reopen it. Once addressed — someone says
 * the work is done — closing it is confirming that, its main action; a resolved one only reopens.
 */
const ThreadActions = ({ thread }: ThreadActionsProps) => {
  const { reply, setStatus } = use(CommentsContext);
  const [answer, setAnswer] = useState('');
  const [sending, setSending] = useState(false);
  const resolved = thread.status === 'resolved';
  const addressed = thread.status === 'addressed';

  const handleAnswer = useCallback((value: string) => setAnswer(value), []);

  const handleReply = useCallback(async () => {
    setSending(true);
    if (await reply(thread.id, answer)) {
      setAnswer('');
    }

    setSending(false);
  }, [answer, reply, thread.id]);

  const handleStatus = useCallback(
    () => void setStatus(thread.id, resolved ? 'open' : 'resolved'),
    [resolved, setStatus, thread.id]
  );

  return (
    <div className="border-ui-line flex flex-col gap-1.5 border-t pt-2.5">
      {!resolved && (
        <MentionTextArea
          rows={2}
          placeholder="Reply — @ to mention someone"
          aria-label="Reply"
          value={answer}
          onChange={handleAnswer}
        />
      )}
      <span className="flex items-center justify-end gap-1">
        {addressed && (
          <Button size="xs" iconPlacement="before" title="The work was done: resolve the thread" onClick={handleStatus}>
            <Button.Icon icon="fa-solid fa-check" />
            Confirm it’s done
          </Button>
        )}
        {!addressed && (
          <Button size="xs" intent="secondary" iconPlacement="before" onClick={handleStatus}>
            <Button.Icon icon={resolved ? 'fa-solid fa-rotate-left' : 'fa-solid fa-check'} />
            {resolved ? 'Reopen' : 'Resolve'}
          </Button>
        )}
        {!resolved && (
          <Button
            size="xs"
            intent={addressed ? 'secondary' : undefined}
            disabled={sending || !answer.trim()}
            onClick={handleReply}
          >
            Reply
          </Button>
        )}
      </span>
    </div>
  );
};

export default ThreadActions;
