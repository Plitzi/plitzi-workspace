import Button from '@plitzi/plitzi-ui/Button';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { use, useCallback, useState } from 'react';

import ReviewsContext from '../../../../ReviewsContext';

export type ReviewDecisionProps = {
  reviewId: string;
  /** Told once a verdict is given: the form goes, the verdict said in its place. */
  onDecided?: () => void;
};

/**
 * A reviewer's verdict: approve the version; ask for what should change — said in a note, and on the elements it is
 * about as comments; or reject it, a note optional — reworked and asked again, or dropped.
 */
const ReviewDecision = ({ reviewId, onDecided }: ReviewDecisionProps) => {
  const { decide } = use(ReviewsContext);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  const handleNote = useCallback((value: string) => setNote(value), []);

  const handleApprove = useCallback(async () => {
    setSending(true);
    if (await decide(reviewId, 'approved', note)) {
      setNote('');
      onDecided?.();
    }

    setSending(false);
  }, [decide, note, onDecided, reviewId]);

  const handleReject = useCallback(async () => {
    setSending(true);
    if (await decide(reviewId, 'rejected', note)) {
      setNote('');
      onDecided?.();
    }

    setSending(false);
  }, [decide, note, onDecided, reviewId]);

  const handleChanges = useCallback(async () => {
    setSending(true);
    if (await decide(reviewId, 'changes-requested', note)) {
      setNote('');
      onDecided?.();
    }

    setSending(false);
  }, [decide, note, onDecided, reviewId]);

  return (
    <div className="flex flex-col gap-1.5">
      <TextArea
        size="xs"
        rows={2}
        aria-label="Your note"
        placeholder="A word with your verdict — what should change, when you ask for changes; why, when you reject it"
        value={note}
        onChange={handleNote}
      />
      <span className="flex flex-wrap justify-end gap-1">
        <Button size="xs" intent="secondary" disabled={sending} className="mr-auto" onClick={handleReject}>
          Reject
        </Button>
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
