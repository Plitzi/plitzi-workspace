import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useCallback } from 'react';

import { confirmFooter } from '@plitzi/sdk-style/builder';

import type { SketchAuthor } from '@plitzi/sdk-shared/sketch';

export type DeletionAsked = {
  /** A sketch, a page, or several things selected at once — their title then what they are: "3 pages and 2 notes". */
  kind: 'sketch' | 'page' | 'selection';
  title: string;
  /** Who made it: named when it is not the person deleting it. */
  by: SketchAuthor;
  /** The person deleting it. */
  viewerId: number | null;
  /** A sketch's pages, which go with it. */
  pages?: number;
  /** A page's comment threads, which go with it and no undo brings back. */
  threads?: number;
};

/**
 * One small confirmation before a sketch, or a page's comment threads, go for good — saying what goes with it and whose
 * it is when it is someone else's. A page itself comes back with ⌘Z; its threads do not.
 */
const useConfirmDeletion = () => {
  const { showDialog } = useModal();

  return useCallback(
    async ({ kind, title, by, viewerId, pages, threads = 0 }: DeletionAsked): Promise<boolean> => {
      const whose = by.userId !== viewerId && by.name ? `${by.name} made it. ` : '';
      const threadsGo = threads === 1 ? 'comment thread' : `${String(threads)} comment threads`;
      const withIt =
        kind === 'sketch'
          ? `Its ${pages === 1 ? 'page' : `${String(pages ?? 0)} pages`}, their pictures and their comments will be deleted too. This cannot be undone.`
          : kind === 'page'
            ? `Its ${threadsGo} will be deleted too. ⌘Z brings back the page, but not its comments.`
            : `The ${threadsGo} on their pages will be deleted too. ⌘Z brings them back, but not the comments.`;
      const asked = kind === 'selection' ? `Delete ${title}?` : `Delete the ${kind} “${title}”?`;
      const answer: unknown = await showDialog(
        <Modal.Header>
          <h4 className="text-sm font-semibold">{asked}</h4>
        </Modal.Header>,
        <Modal.Body>
          <p className="text-sm">{`${whose}${withIt}`}</p>
        </Modal.Body>,
        confirmFooter('Delete', true),
        { size: 'sm' }
      );

      return answer === true;
    },
    [showDialog]
  );
};

export default useConfirmDeletion;
