import { useCallback } from 'react';

import useConfirmDeletion from './useConfirmDeletion';
import { groupDeleted, groupSaid } from '../helpers/group';

import type { SketchSelection } from '../helpers/selection';
import type { SketchAuthor, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';
import type { CommentsContextValue } from '@pmodules/Comments/CommentsContext';

export type DeleteSelectedOptions = {
  sketchId: string;
  me: SketchAuthor;
  threads: CommentsContextValue['threads'];
  change: (operations: SketchOperation[]) => readonly SketchIssue[];
  /** The page in hand: what is selected is on it, or it is. */
  page: SketchPage | undefined;
  selection: SketchSelection;
  selectedIds: readonly string[];
  setSelection: (selection: SketchSelection) => void;
};

/**
 * Deleting what is selected — layers and objects of a page, the page, a note, a reference, or several things at once —
 * in one write, so ⌘Z brings it back: asked first only when comment threads, which no undo brings back, go with it.
 */
const useDeleteSelected = ({
  sketchId,
  me,
  threads,
  change,
  page,
  selection,
  selectedIds,
  setSelection
}: DeleteSelectedOptions) => {
  const confirmDeletion = useConfirmDeletion();

  return useCallback(async () => {
    if (selection?.kind === 'many') {
      // ⌘Z brings them all back, but not their pages' comment threads: only a selection with threads is asked for.
      const threadsOn = threads.filter(
        thread => thread.sketchId === sketchId && selection.pageIds.includes(thread.pageId)
      ).length;
      if (
        threadsOn > 0 &&
        !(await confirmDeletion({
          kind: 'selection',
          title: groupSaid(selection),
          by: me,
          viewerId: me.userId,
          threads: threadsOn
        }))
      ) {
        return;
      }

      change(groupDeleted(selection));
    } else if (selection?.kind === 'note') {
      change([{ op: 'deleteNote', id: selection.noteId }]);
    } else if (selection?.kind === 'reference') {
      change([{ op: 'deleteReference', id: selection.referenceId }]);
    } else if (page && selectedIds.length > 0) {
      change([{ op: 'delete', pageId: page.id, ids: [...selectedIds] }]);
    } else if (page) {
      // ⌘Z brings a page back whole, but not its comment threads: only a page with threads is asked for.
      const threadsOn = threads.filter(thread => thread.sketchId === sketchId && thread.pageId === page.id).length;
      if (
        threadsOn > 0 &&
        !(await confirmDeletion({
          kind: 'page',
          title: page.title,
          by: page.createdBy,
          viewerId: me.userId,
          threads: threadsOn
        }))
      ) {
        return;
      }

      change([{ op: 'deletePage', pageId: page.id }]);
    } else {
      return;
    }

    setSelection(undefined);
  }, [change, confirmDeletion, me, page, selection, selectedIds, setSelection, sketchId, threads]);
};

export default useDeleteSelected;
