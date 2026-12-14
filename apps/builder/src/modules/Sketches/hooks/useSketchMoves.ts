import { useCallback } from 'react';

import { newSketchNodeId } from '../helpers/ids';
import { carriedOut } from '../helpers/landing';

import type { PagePlace } from '../helpers/pagePlace';
import type { SketchSelection } from '../helpers/selection';
import type { SketchBox, SketchIssue, SketchOperation, SketchPage } from '@plitzi/sdk-shared/sketch';

export type SketchMovesOptions = {
  pages: Record<string, SketchPage>;
  ordered: readonly SketchPage[];
  change: (operations: SketchOperation[], options?: { mergeKey?: string }) => readonly SketchIssue[];
  setSelection: (selection: SketchSelection) => void;
};

/**
 * What a hand does to the sketch's things, written: layers and objects placed, carried off their page, pages moved
 * and resized, notes and references moved and written in.
 */
const useSketchMoves = ({ pages, ordered, change, setSelection }: SketchMovesOptions) => {
  const handlePlace = useCallback(
    (placedPageId: string, boxes: Record<string, SketchBox>) =>
      change(
        Object.entries(boxes).map(([id, box]): SketchOperation => ({ op: 'update', pageId: placedPageId, id, box }))
      ),
    [change]
  );

  const handleCarryOut = useCallback(
    (fromPageId: string, drawn: Record<string, SketchBox>) => {
      const from = Object.hasOwn(pages, fromPageId) ? pages[fromPageId] : undefined;
      const out = from ? carriedOut(from, drawn, ordered, () => newSketchNodeId('page')) : undefined;
      if (out && change(out.operations).length === 0) {
        setSelection({ kind: 'page', pageId: out.pageId, nodeIds: out.ids });
      }
    },
    [change, ordered, pages, setSelection]
  );

  const handlePlacePage = useCallback(
    (placedPageId: string, place: PagePlace) => change([{ op: 'updatePage', pageId: placedPageId, ...place }]),
    [change]
  );

  const handleMoveNote = useCallback(
    (noteId: string, x: number, y: number) => change([{ op: 'updateNote', id: noteId, x, y }]),
    [change]
  );

  const handleNoteText = useCallback(
    (noteId: string, text: string) => change([{ op: 'updateNote', id: noteId, text }], { mergeKey: `${noteId}:text` }),
    [change]
  );

  const handleMoveReference = useCallback(
    (referenceId: string, x: number, y: number) => change([{ op: 'updateReference', id: referenceId, x, y }]),
    [change]
  );

  return { handlePlace, handleCarryOut, handlePlacePage, handleMoveNote, handleNoteText, handleMoveReference };
};

export default useSketchMoves;
