import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback } from 'react';

import type { SketchAuthor } from '@plitzi/sdk-shared/sketch';

export type DeletionAsked = {
  kind: 'sketch' | 'page';
  title: string;
  /** Who made it: named when it is not the person deleting it. */
  by: SketchAuthor;
  /** The person deleting it. */
  viewerId: number | null;
  /** A sketch's pages, which go with it. */
  pages?: number;
};

/**
 * One confirmation before a sketch or a page goes for good, saying what goes with it and whose it is when it is
 * someone else's: what is deleted cannot be brought back.
 */
const useConfirmDeletion = () => {
  const { showDialog } = useModal();

  return useCallback(
    async ({ kind, title, by, viewerId, pages }: DeletionAsked): Promise<boolean> => {
      const whose = by.userId !== viewerId && by.name ? `${by.name} made it. ` : '';
      const withIt =
        kind === 'sketch'
          ? `Its ${pages === 1 ? 'page' : `${String(pages ?? 0)} pages`}, their pictures and comment threads go with it.`
          : 'Its comment threads go with it.';
      const answer: unknown = await showDialog(
        <Modal.Header>
          <h4>{`Delete the ${kind} “${title}”`}</h4>
        </Modal.Header>,
        <Modal.Body>
          <p className="px-3 py-2 text-sm">{`${whose}${withIt} This cannot be undone.`}</p>
        </Modal.Body>
      );

      return answer === true;
    },
    [showDialog]
  );
};

export default useConfirmDeletion;
