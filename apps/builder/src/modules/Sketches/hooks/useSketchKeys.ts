import { useCallback } from 'react';

import { copyOf, group, nudge, pasteOnto, ungroup } from '../helpers/commands';
import { commandOf, isTyping } from '../helpers/keys';
import { nodeIdsOf, pageIdOf } from '../helpers/selection';

import type { SketchDocument } from './useSketchDocument';
import type { SketchSelection } from '../helpers/selection';
import type { SketchNode, SketchOperation } from '@plitzi/sdk-shared/sketch';
import type { KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react';

/**
 * The sketch's keys while it has the focus — a design tool's: arrows nudge (⇧ by 10), ⌫ deletes, ⌘D duplicates,
 * ⌘C/⌘V copy and paste, ⌘G and ⇧⌘G group and ungroup, ⌘[ and ⌘] send back and bring forward, ⌘A selects the
 * page's all, Escape lets go, ⌘Z and ⇧⌘Z undo and redo. A key in a field is the field's.
 */
/** What was copied, kept while the sketches are open — so it pastes into another page or another sketch. */
export type SketchClipboard = RefObject<{ pageId: string; nodes: SketchNode[] } | undefined>;

const useSketchKeys = (
  document: SketchDocument,
  selection: SketchSelection,
  setSelection: (selection: SketchSelection) => void,
  onDelete: () => void,
  clipboard: SketchClipboard
) => {
  const { change, pages, undo, redo } = document;

  return useCallback(
    (e: ReactKeyboardEvent) => {
      if (isTyping(e.target)) {
        return;
      }

      const command = commandOf(e.nativeEvent);
      const pageId = pageIdOf(selection);
      const page = pageId && Object.hasOwn(pages, pageId) ? pages[pageId] : undefined;
      const ids = nodeIdsOf(selection);
      // ⌘V is the paste event's: a picture or words from elsewhere are read there, a copy of the sketch's here.
      if (!command && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v' && page && clipboard.current) {
        const pasted = pasteOnto(page, clipboard.current.nodes, clipboard.current.pageId === page.id);
        if (pasted.operations.length > 0) {
          e.preventDefault();
          change(pasted.operations);
          setSelection({ kind: 'page', pageId: page.id, nodeIds: pasted.ids });
        }

        return;
      }

      if (!command) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      const write = (operations: SketchOperation[]) => {
        if (operations.length > 0) {
          change(operations);
        }
      };
      switch (command.type) {
        case 'undo':
          undo();
          break;
        case 'redo':
          redo();
          break;
        case 'deselect':
          setSelection(page ? { kind: 'page', pageId: page.id, nodeIds: [] } : undefined);
          break;
        case 'all':
          if (page) {
            setSelection({ kind: 'page', pageId: page.id, nodeIds: Object.keys(page.nodes) });
          }

          break;
        case 'delete':
          onDelete();
          break;
        case 'copy':
          if (page && ids.length > 0) {
            clipboard.current = { pageId: page.id, nodes: copyOf(page, ids) };
          }

          break;
        case 'duplicate':
          if (page && ids.length > 0) {
            const pasted = pasteOnto(page, copyOf(page, ids), true);
            write(pasted.operations);
            setSelection({ kind: 'page', pageId: page.id, nodeIds: pasted.ids });
          }

          break;
        case 'group':
          if (page) {
            const grouped = group(page, ids);
            write(grouped.operations);
            if (grouped.id) {
              setSelection({ kind: 'page', pageId: page.id, nodeIds: [grouped.id] });
            }
          }

          break;
        case 'ungroup':
          if (page && ids.length === 1) {
            write(ungroup(page, ids[0]));
            setSelection({ kind: 'page', pageId: page.id, nodeIds: [] });
          }

          break;
        case 'front':
        case 'back':
          if (page) {
            const to = command.type === 'front' ? 'front' : 'back';
            write(ids.map((id): SketchOperation => ({ op: 'order', pageId: page.id, id, to })));
          }

          break;
        case 'nudge':
          if (page) {
            change(nudge(page, ids, command.dx, command.dy), { mergeKey: `nudge:${ids.join(',')}` });
          }

          break;
      }
    },
    [change, clipboard, onDelete, pages, redo, selection, setSelection, undo]
  );
};

export default useSketchKeys;
