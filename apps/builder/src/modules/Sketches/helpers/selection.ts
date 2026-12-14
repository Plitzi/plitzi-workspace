/**
 * What is selected on a sketch: layers and objects of a page (none: the page itself), a note, a reference — or several
 * of the sketch's own things at once, pages, loose elements, notes and references, as a rectangle dragged over its
 * ground takes them.
 */
export type SketchSelection =
  | { kind: 'page'; pageId: string; nodeIds: string[] }
  | ({ kind: 'many' } & SketchGroup)
  | { kind: 'note'; noteId: string }
  | { kind: 'reference'; referenceId: string }
  | undefined;

/** Several of the sketch's own things: pages (a loose element is one), notes and references. */
export type SketchGroup = { pageIds: string[]; noteIds: string[]; referenceIds: string[] };

/** The page selected, or the page of what is selected on one. */
export const pageIdOf = (selection: SketchSelection): string | undefined =>
  selection?.kind === 'page' ? selection.pageId : undefined;

/** The layers and objects selected on a page. */
export const nodeIdsOf = (selection: SketchSelection): string[] =>
  selection?.kind === 'page' ? selection.nodeIds : [];
