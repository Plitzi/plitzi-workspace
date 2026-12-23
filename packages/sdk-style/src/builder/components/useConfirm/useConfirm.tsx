import Button from '@plitzi/plitzi-ui/Button';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback } from 'react';

import type { MouseEvent, ReactNode } from 'react';

export type ConfirmTone = 'danger' | 'primary';

export type Question = {
  /** What is asked, naming what it is asked about: `Remove “Pricing”?`. */
  title: string;
  /** What comes of it, and what does not come back. */
  body?: ReactNode;
  /** The verb of the button that does it, the same the person pressed. */
  action: string;
  /** Red, unless nothing is taken away. */
  tone?: ConfirmTone;
};

/**
 * A question asked before something is done, one way for all: the verb and the name in the title, what comes of it under
 * it, the same verb on the button. What the header's Undo brings back is done without asking.
 */
const useConfirm = (): ((question: Question) => Promise<boolean>) => {
  const { showDialog } = useModal();

  return useCallback(
    async ({ title, body, action, tone = 'danger' }) =>
      (await showDialog<boolean>(
        <Modal.Header>
          <h4 className="min-w-0 break-words">{title}</h4>
        </Modal.Header>,
        body !== undefined && (
          <Modal.Body>
            <div className="text-ui-fg-muted flex flex-col gap-2 text-sm">{body}</div>
          </Modal.Body>
        ),
        ({ onSubmit, onClose }) => (
          <Modal.Footer gap={3} justify="end">
            <Button size="sm" intent="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" intent={tone} onClick={(e: MouseEvent) => onSubmit(e, true)}>
              {action}
            </Button>
          </Modal.Footer>
        ),
        { size: 'sm' }
      )) === true,
    [showDialog]
  );
};

export default useConfirm;
