import Button from '@plitzi/plitzi-ui/Button';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { use, useCallback, useState } from 'react';

import ReviewsContext from '../../../../ReviewsContext';

export type ReviewDecisionProps = { reviewId: string };

/**
 * A reviewer's verdict: approve the version, or ask for what should change — said in a note, and on the elements it is
 * about as comments.
 */
const ReviewDecision = ({ reviewId }: ReviewDecisionProps) => {
  const { decide } = use(ReviewsContext);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const handleNote = useCallback((value: string) => setNote(value), []);

  const handleApprove = useCallback(async () => {
    setSending(true);
    if (await decide(reviewId, 'approved', note)) {
      setNote('');
    }

    setSending(false);
  }, [decide, note, reviewId]);

  const handleChanges = useCallback(async () => {
    setSending(true);
    if (await decide(reviewId, 'changes-requested', note)) {
      setNote('');
    }

    setSending(false);
  }, [decide, note, reviewId]);

  return (
    <div className="flex flex-col gap-1.5">
      <TextArea
        size="xs"
        rows={2}
        aria-label="Your note"
        placeholder="A word with your verdict — what should change, when you ask for changes"
        value={note}
        onChange={handleNote}
      />
      <span className="flex justify-end gap-1">
        <Button
          size="xs"
          intent="secondary"
          disabled={sending || !note.trim()}
          title={note.trim() ? undefined : 'Say what should change first'}
          onClick={handleChanges}
        >
          Ask for changes
        </Button>
        <Button size="xs" disabled={sending} onClick={handleApprove}>
          Approve
        </Button>
      </span>
    </div>
  );
};

export default ReviewDecision;
