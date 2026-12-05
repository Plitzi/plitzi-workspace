/**
 * Editing, a click selects the element under it: the space's own pseudo-elements take no pointer — a stretched link's
 * `::after` laid over its card, a decoration over a section — or they stand between the author and every element
 * beneath them. Unlayered, it is above the space's styles, which the canvas keeps in a layer. In preview the page acts
 * as a published one, its links stretched as they were written.
 */
export const EDIT_CANVAS_CSS =
  '.builder-iframe .plitzi-component::before, .builder-iframe .plitzi-component::after { pointer-events: none; }';

export const canvasEditCss = (previewMode: boolean): string => (previewMode ? '' : EDIT_CANVAS_CSS);
