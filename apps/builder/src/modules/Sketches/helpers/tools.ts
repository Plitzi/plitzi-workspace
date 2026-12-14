import { KIND_TOOLS } from './kinds';

import type { SketchObjectKind } from '@plitzi/sdk-shared/sketch';

/**
 * What the pointer does on the sketch: select and move, pan the view, or put something down where it is clicked — a
 * page, a note, or an object of a kind on the page under it.
 */
export type SketchTool = 'select' | 'hand' | 'page' | 'note' | SketchObjectKind;

export type SketchToolEntry = { tool: SketchTool; icon: string; label: string; key?: string };

/** A key per kind, as design tools give them: T text, R a shape (rectangle), B button, I image, L link, F field. */
const TOOL_KEY_OF: Partial<Record<SketchObjectKind, string>> = {
  text: 't',
  shape: 'r',
  button: 'b',
  image: 'i',
  link: 'l',
  input: 'f'
};

/** The rail, top to bottom, in groups: how the view is moved, what is put on the sketch, what goes on a page. */
export const TOOL_GROUPS: readonly (readonly SketchToolEntry[])[] = [
  [
    { tool: 'select', icon: 'fa-solid fa-arrow-pointer', label: 'Select and move', key: 'v' },
    { tool: 'hand', icon: 'fa-regular fa-hand', label: 'Move the view (or hold space)', key: 'h' }
  ],
  [
    { tool: 'page', icon: 'fa-regular fa-file', label: 'A page: click where it goes', key: 'p' },
    { tool: 'note', icon: 'fa-regular fa-note-sticky', label: 'A note: click where it goes', key: 'n' }
  ],
  KIND_TOOLS.map(entry => ({
    tool: entry.kind,
    icon: entry.icon,
    label: `${entry.label} — click on a page`,
    ...(TOOL_KEY_OF[entry.kind] ? { key: TOOL_KEY_OF[entry.kind] } : {})
  }))
];

/** The tool a plain key picks, if any. */
export const toolOfKey = (key: string): SketchTool | undefined =>
  TOOL_GROUPS.flat().find(entry => entry.key === key.toLowerCase())?.tool;

/** Whether a tool puts something down where it is clicked. */
export const isPlacing = (tool: SketchTool): boolean => tool !== 'select' && tool !== 'hand';
