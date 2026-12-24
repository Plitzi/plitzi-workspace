import { SKETCH_BLOCKS, SKETCH_PAGE_TEMPLATES } from '@plitzi/sdk-authoring';

import { FIT_KEYS, SKETCH_ACTIONS, SKETCH_ACTION_SAID } from './keys';
import { libraryMatches } from './library';
import { TOOL_GROUPS } from './tools';

import type { SketchAction } from './keys';
import type { SketchTool } from './tools';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/** What ⌘K finds: an action on what is selected, a tool, a page to go to, a block or a whole page to put down. */
export type PaletteEntry = { id: string; label: string; group: string; keys?: string } & (
  | { kind: 'action'; action: SketchAction }
  | { kind: 'tool'; tool: SketchTool }
  | { kind: 'page'; pageId: string }
  | { kind: 'block'; blockId: string }
  | { kind: 'template'; templateId: string }
  | { kind: 'fit' }
);

/** How many it lists at once: the first, as they are found. */
const SHOWN = 40;

/**
 * Everything ⌘K may do now, in the order it lists them — the actions that do something to what is selected, the tools,
 * the sketch's pages, the library's blocks and whole pages — those that say what is typed, every word of it.
 */
export const paletteEntries = (
  query: string,
  pages: readonly Pick<SketchPage, 'id' | 'title'>[],
  can: (action: SketchAction) => boolean
): PaletteEntry[] => {
  const all: PaletteEntry[] = [
    ...SKETCH_ACTIONS.filter(can).map((action): PaletteEntry => ({
      id: `action:${action}`,
      kind: 'action',
      action,
      label: SKETCH_ACTION_SAID[action].label,
      keys: SKETCH_ACTION_SAID[action].keys,
      group: 'Actions'
    })),
    { id: 'fit', kind: 'fit', label: 'Show everything', keys: FIT_KEYS, group: 'View' },
    ...TOOL_GROUPS.flat().map((entry): PaletteEntry => ({
      id: `tool:${entry.tool}`,
      kind: 'tool',
      tool: entry.tool,
      label: entry.label,
      ...(entry.key ? { keys: entry.key.toUpperCase() } : {}),
      group: 'Tools'
    })),
    ...pages.map((page): PaletteEntry => ({
      id: `page:${page.id}`,
      kind: 'page',
      pageId: page.id,
      label: page.title,
      group: 'Go to'
    })),
    ...SKETCH_BLOCKS.map((block): PaletteEntry => ({
      id: `block:${block.id}`,
      kind: 'block',
      blockId: block.id,
      label: `${block.title} — ${block.what}`,
      group: `Blocks · ${block.section}`
    })),
    ...SKETCH_PAGE_TEMPLATES.map((template): PaletteEntry => ({
      id: `template:${template.id}`,
      kind: 'template',
      templateId: template.id,
      label: `${template.title} — ${template.what}`,
      group: 'Whole pages'
    }))
  ];

  return all.filter(entry => libraryMatches(query, entry.label, entry.group)).slice(0, SHOWN);
};

/** Keeps a click inside ⌘K's box from closing it, as a click around it does. */
export const stopClick = (e: { stopPropagation: () => void }): void => e.stopPropagation();
