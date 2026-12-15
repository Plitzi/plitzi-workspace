import { useCallback } from 'react';

import type { LibraryDragKind } from '../helpers/library';
import type { PaletteEntry } from '../helpers/palette';
import type { SketchSelection } from '../helpers/selection';
import type { SketchTool } from '../helpers/tools';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

export type PaletteEntryOptions = {
  pages: Record<string, SketchPage>;
  setTool: (tool: SketchTool) => void;
  setSelection: (selection: SketchSelection) => void;
  centerOn: (x: number, y: number) => void;
  /** A block or a whole page of the library put down, as a click on it there does. */
  pick: (kind: LibraryDragKind, id: string) => void;
  /** Everything shown. */
  fit: () => void;
};

/** What ⌘K found, done: a tool taken up, a page gone to and selected, a block or a whole page put down, all shown. */
const usePaletteEntry = ({ pages, setTool, setSelection, centerOn, pick, fit }: PaletteEntryOptions) =>
  useCallback(
    (entry: Exclude<PaletteEntry, { kind: 'action' }>) => {
      switch (entry.kind) {
        case 'tool':
          setTool(entry.tool);
          break;
        case 'page': {
          const found = Object.hasOwn(pages, entry.pageId) ? pages[entry.pageId] : undefined;
          if (found) {
            setSelection({ kind: 'page', pageId: found.id, nodeIds: [] });
            centerOn(found.x + found.width / 2, found.y + Math.min(found.height, 900) / 2);
          }

          break;
        }

        case 'block':
          pick('block', entry.blockId);
          break;
        case 'template':
          pick('template', entry.templateId);
          break;
        case 'fit':
          fit();
          break;
      }
    },
    [centerOn, fit, pages, pick, setSelection, setTool]
  );

export default usePaletteEntry;
