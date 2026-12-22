import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { use, useCallback, useMemo, useState } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { confirmFooter } from '@plitzi/sdk-style/builder';

import CommentsContext from '../../CommentsContext';
import { doneLooking, elementOf } from '../../helpers';

/**
 * What keeps feedback from piling up: the threads that look done — addressed over a week ago and never closed, or on
 * an element no longer in the space — counted, and resolved at once once the person confirms it.
 */
const TidyUp = () => {
  const [[flat, components]] = useBuilderStore(['schema.flat', 'schema.components']);
  const { threads, setStatus } = use(CommentsContext);
  const { showDialog } = useModal();
  const [busy, setBusy] = useState(false);
  // A day is the grain this is read at: the threads that crossed the line since the panel opened wait for the next read.
  const [now] = useState(() => Date.now());
  const { addressed, detached } = useMemo(
    () => doneLooking(threads, now, elementId => elementOf({ flat, components }, elementId) !== undefined),
    [components, flat, now, threads]
  );
  const total = addressed.length + detached.length;

  const handleResolve = useCallback(async () => {
    const parts = [
      addressed.length > 0 ? `${String(addressed.length)} addressed over a week ago` : '',
      detached.length > 0 ? `${String(detached.length)} on elements no longer in the space` : ''
    ].filter(Boolean);
    const confirmed = await showDialog(
      <Modal.Header>
        <h4>Resolve the threads that look done?</h4>
      </Modal.Header>,
      <Modal.Body>
        <p>{parts.join(', and ')}. You can find them in Resolved and reopen them.</p>
      </Modal.Body>,
      confirmFooter('Resolve them', true, 'primary'),
      { size: 'sm' }
    );
    if (!confirmed) {
      return;
    }

    setBusy(true);
    for (const thread of [...addressed, ...detached]) {
      await setStatus(thread.id, 'resolved');
    }

    setBusy(false);
  }, [addressed, detached, setStatus, showDialog]);

  const handleClick = useCallback(() => void handleResolve(), [handleResolve]);

  if (total === 0) {
    return null;
  }

  return (
    <span className="bg-ui-raised text-ui-fg-muted flex items-center gap-2 rounded px-2 py-1.5 text-[11px]">
      <span className="min-w-0 grow">
        {total === 1 ? '1 thread looks done' : `${String(total)} threads look done`}: answered long ago, or about
        something that was removed.
      </span>
      <Button size="xs" intent="secondary" disabled={busy} onClick={handleClick}>
        Resolve them
      </Button>
    </span>
  );
};

export default TidyUp;
