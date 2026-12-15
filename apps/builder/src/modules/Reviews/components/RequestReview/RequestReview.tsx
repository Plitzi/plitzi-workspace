import Button from '@plitzi/plitzi-ui/Button';
import Checkbox from '@plitzi/plitzi-ui/Checkbox';
import Select from '@plitzi/plitzi-ui/Select';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import { use, useCallback, useMemo, useState } from 'react';

import { isBranchDocumentsKey } from '@plitzi/sdk-shared/branches';
import { revisionTitle } from '@pmodules/App/helpers/environments';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import { snapshotKey, snapshotOfKey, versionTitle } from '../../helpers';
import ReviewsContext from '../../ReviewsContext';

import type { SpaceSnapshot } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

// Named as none: the builder fills in its own environment — the draft's — where a query names none.
const recent = { environment: null, limit: 30 };
const snapshotsOf = (response: { SpaceSnapshots: SpaceSnapshot[] } | undefined) => response?.SpaceSnapshots ?? [];

export type RequestReviewProps = {
  /** Folds the form away: after asking, or when the reader gives up. */
  onClose: () => void;
};

/**
 * Asking for a version's review: a snapshot — the one the publish sheet or the Activity picked, or any recent one — the
 * people who may publish it to look, and a word for them. A version, never the draft: what is approved is what ships.
 */
const RequestReview = ({ onClose }: RequestReviewProps) => {
  const { approvers, viewerId, draft, askFor, request } = use(ReviewsContext);
  const { data: snapshots = [] } = useGraphQL('SpaceSnapshots', snapshotsOf, recent, { revalidateOnMount: true });
  const [picked, setPicked] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const others = useMemo(() => approvers.filter(person => person.userId !== viewerId), [approvers, viewerId]);
  const chosen = draft ? snapshotKey(draft.environment, draft.revision) : '';

  const handleVersion = useCallback((value: string) => askFor(snapshotOfKey(value)), [askFor]);

  const handleNote = useCallback((value: string) => setNote(value), []);

  const handleReviewer = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    const userId = Number(e.target.value);
    setPicked(list => (e.target.checked ? [...list, userId] : list.filter(each => each !== userId)));
  }, []);

  const handleAsk = useCallback(async () => {
    if (!draft) {
      return;
    }

    setSending(true);
    if (await request(draft, picked, note)) {
      setPicked([]);
      setNote('');
      setSending(false);
      onClose();

      return;
    }

    setSending(false);
  }, [draft, note, onClose, picked, request]);

  const handleCancel = useCallback(() => {
    askFor(undefined);
    onClose();
  }, [askFor, onClose]);

  return (
    <section
      className="border-ui-line-strong bg-ui-panel m-2 flex flex-col gap-2 rounded-lg border p-3"
      aria-label="Ask for a review"
    >
      <h4 className="text-xs font-semibold">Ask for a review</h4>
      <Select size="xs" label="Version" value={chosen} onChange={handleVersion}>
        <option value="">Pick a snapshot…</option>
        {draft && isBranchDocumentsKey(draft.environment) && (
          <option value={snapshotKey(draft.environment, draft.revision)}>
            {versionTitle(draft.environment, draft.revision)}
          </option>
        )}
        {snapshots.map(snapshot => (
          <option
            key={snapshotKey(snapshot.environment, snapshot.revision)}
            value={snapshotKey(snapshot.environment, snapshot.revision)}
          >
            {revisionTitle(snapshot.environment, snapshot.revision)}
            {snapshot.description ? ` — ${snapshot.description}` : ''}
          </option>
        ))}
      </Select>
      {others.length === 0 && (
        <p className="text-ui-fg-subtle text-[11px]">
          Nobody else may approve this space's versions: give someone Reviewer or Can publish.
        </p>
      )}
      {others.length > 0 && (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-ui-fg-muted mb-1 text-[11px]">Who should look</legend>
          {others.map(person => (
            <Checkbox
              key={person.userId}
              size="xs"
              id={`reviewer-${String(person.userId)}`}
              label={`@${person.name}`}
              value={String(person.userId)}
              checked={picked.includes(person.userId)}
              onChange={handleReviewer}
            />
          ))}
        </fieldset>
      )}
      <TextArea size="xs" label="Note" placeholder="What to look at" rows={2} value={note} onChange={handleNote} />
      <span className="flex items-center justify-end gap-1">
        <Button size="xs" intent="secondary" onClick={handleCancel}>
          Cancel
        </Button>
        <Button size="xs" disabled={!draft || sending} onClick={handleAsk}>
          Ask for review
        </Button>
      </span>
    </section>
  );
};

export default RequestReview;
