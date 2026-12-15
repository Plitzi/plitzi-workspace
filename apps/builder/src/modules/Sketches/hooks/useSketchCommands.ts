import { useCallback, useRef } from 'react';

import { copyOf, group, nudge, pasteOnto, styledLike, ungroup } from '../helpers/commands';
import { groupItems, groupMoved, itemsOf } from '../helpers/group';
import { nodeIdsOf, pageIdOf } from '../helpers/selection';

import type { SketchDocument } from './useSketchDocument';
import type { SketchAction, SketchCommand } from '../helpers/keys';
import type { SketchSelection } from '../helpers/selection';
import type { SketchLook, SketchNode, SketchOperation } from '@plitzi/sdk-shared/sketch';
import type { RefObject } from 'react';

/** What was copied, kept while the sketches are open — so it pastes into another page or another sketch. */
export type SketchClipboard = RefObject<{ pageId: string; nodes: SketchNode[] } | undefined>;

export type SketchCommands = {
  /** What the sketch does — by a key, its menu or ⌘K: true when it did something. */
  run: (command: SketchCommand) => boolean;
  /** Whether an action does something to what is selected now. */
  can: (action: SketchAction) => boolean;
};

/**
 * The sketch's actions on what is selected, in one place — undo and redo, copy, paste and duplicate, a look copied and
 * put on others, a layer made or undone, the order, select all, let go, the arrows' nudge — so the keys, the menu a
 * right click opens and ⌘K do each the same.
 */
const useSketchCommands = (
  document: SketchDocument,
  selection: SketchSelection,
  setSelection: (selection: SketchSelection) => void,
  onDelete: () => void,
  clipboard: SketchClipboard
): SketchCommands => {
  const { change, pages, undo, redo, sketch } = document;
  // A look copied (⌥⌘C), kept while the sketch is open.
  const copiedLook = useRef<SketchLook>(undefined);
  const pageId = pageIdOf(selection);
  const page = pageId && Object.hasOwn(pages, pageId) ? pages[pageId] : undefined;
  const ids = nodeIdsOf(selection);

  const can = useCallback(
    (action: SketchAction): boolean => {
      switch (action) {
        case 'undo':
        case 'redo':
        case 'all':
          return true;
        case 'deselect':
          return selection !== undefined;
        case 'paste':
          return page !== undefined && clipboard.current !== undefined;
        case 'paste-style':
          return page !== undefined && ids.length > 0 && copiedLook.current !== undefined;
        case 'copy-style':
        case 'ungroup':
          return page !== undefined && ids.length === 1;
        case 'delete':
          return selection !== undefined;
        case 'copy':
        case 'duplicate':
        case 'group':
        case 'front':
        case 'back':
          return page !== undefined && ids.length > 0;
      }
    },
    [clipboard, ids.length, page, selection]
  );

  const run = useCallback(
    (command: SketchCommand): boolean => {
      if (command.type !== 'nudge' && !can(command.type)) {
        return false;
      }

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
          } else if (sketch) {
            // Nothing on a page in hand: everything of the sketch, as a rectangle over all of it takes it.
            setSelection({
              kind: 'many',
              pageIds: [...sketch.pageIds],
              noteIds: sketch.notes.map(note => note.id),
              referenceIds: sketch.references.map(reference => reference.id)
            });
          }

          break;
        case 'delete':
          onDelete();
          break;
        case 'copy':
          if (page) {
            clipboard.current = { pageId: page.id, nodes: copyOf(page, ids) };
          }

          break;
        case 'paste':
        case 'duplicate': {
          const from =
            command.type === 'paste' ? clipboard.current : page && { pageId: page.id, nodes: copyOf(page, ids) };
          if (page && from) {
            const pasted = pasteOnto(page, from.nodes, from.pageId === page.id);
            write(pasted.operations);
            setSelection({ kind: 'page', pageId: page.id, nodeIds: pasted.ids });
          }

          break;
        }

        case 'copy-style': {
          const node = page && Object.hasOwn(page.nodes, ids[0]) ? page.nodes[ids[0]] : undefined;
          copiedLook.current = node ? { ...node.look } : copiedLook.current;
          break;
        }

        case 'paste-style':
          if (page && copiedLook.current) {
            write(styledLike(page, ids, copiedLook.current));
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
          if (page) {
            write(ungroup(page, ids[0]));
            setSelection({ kind: 'page', pageId: page.id, nodeIds: [] });
          }

          break;
        case 'front':
        case 'back':
          if (page) {
            const to = command.type;
            write(ids.map((id): SketchOperation => ({ op: 'order', pageId: page.id, id, to })));
          }

          break;
        case 'nudge':
          if (selection?.kind === 'many' && sketch) {
            const ordered = sketch.pageIds.flatMap(id => (Object.hasOwn(pages, id) ? [pages[id]] : []));
            const moved = groupMoved(groupItems(itemsOf(sketch, ordered), selection), command.dx, command.dy);
            if (moved.length > 0) {
              change(moved, { mergeKey: 'nudge:many' });
            }
          } else if (page) {
            change(nudge(page, ids, command.dx, command.dy), { mergeKey: `nudge:${ids.join(',')}` });
          }

          break;
      }

      return true;
    },
    [can, change, clipboard, ids, onDelete, page, pages, redo, selection, setSelection, sketch, undo]
  );

  return { run, can };
};

export default useSketchCommands;
