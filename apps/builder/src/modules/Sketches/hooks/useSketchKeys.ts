import { useCallback, useEffect } from 'react';

import { copyOf, group, nudge, pasteOnto, ungroup } from '../helpers/commands';
import { groupItems, groupMoved, itemsOf } from '../helpers/group';
import { commandOf, isTyping } from '../helpers/keys';
import { nodeIdsOf, pageIdOf } from '../helpers/selection';

import type { SketchDocument } from './useSketchDocument';
import type { SketchSelection } from '../helpers/selection';
import type { SketchNode, SketchOperation } from '@plitzi/sdk-shared/sketch';
import type { RefObject } from 'react';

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
  clipboard: SketchClipboard,
  /** The editor: keys pressed in it, or with nothing focused, are the sketch's. */
  root: RefObject<HTMLElement | null>
): void => {
  const { change, pages, undo, redo } = document;

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Heard on the window — a press on the sketch focuses nothing — but only when the focus is the sketch's.
      const { target } = e;
      const ours =
        target === window.document.body || (target instanceof Node && root.current?.contains(target) === true);
      if (!ours || isTyping(target)) {
        return;
      }

      const command = commandOf(e);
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
          // What is selected on a page lets go to the page; the page, a note or a reference to nothing.
          setSelection(page && ids.length > 0 ? { kind: 'page', pageId: page.id, nodeIds: [] } : undefined);
          break;
        case 'all':
          if (page) {
            setSelection({ kind: 'page', pageId: page.id, nodeIds: Object.keys(page.nodes) });
          } else {
            // Nothing on a page in hand: everything of the sketch, as a rectangle over all of it takes it.
            const { sketch } = document;
            if (sketch) {
              setSelection({
                kind: 'many',
                pageIds: [...sketch.pageIds],
                noteIds: sketch.notes.map(note => note.id),
                referenceIds: sketch.references.map(reference => reference.id)
              });
            }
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
          if (selection?.kind === 'many' && document.sketch) {
            const ordered = document.sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [pages[id]] : []));
            const moved = groupMoved(groupItems(itemsOf(document.sketch, ordered), selection), command.dx, command.dy);
            if (moved.length > 0) {
              change(moved, { mergeKey: 'nudge:many' });
            }
          } else if (page) {
            change(nudge(page, ids, command.dx, command.dy), { mergeKey: `nudge:${ids.join(',')}` });
          }

          break;
      }
    },
    [change, clipboard, document, onDelete, pages, redo, root, selection, setSelection, undo]
  );

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
};

export default useSketchKeys;
