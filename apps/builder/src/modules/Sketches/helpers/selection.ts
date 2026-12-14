/** What is selected on a sketch: layers and objects of a page (none: the page itself), a note, or a reference. */
export type SketchSelection =
  | { kind: 'page'; pageId: string; nodeIds: string[] }
  | { kind: 'note'; noteId: string }
  | { kind: 'reference'; referenceId: string }
  | undefined;

/** The page selected, or the page of what is selected on one. */
export const pageIdOf = (selection: SketchSelection): string | undefined =>
  selection?.kind === 'page' ? selection.pageId : undefined;

/** The layers and objects selected on a page. */
export const nodeIdsOf = (selection: SketchSelection): string[] =>
  selection?.kind === 'page' ? selection.nodeIds : [];
