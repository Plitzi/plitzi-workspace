/**
 * A sketch, as this first step of RFC 0022 keeps it: in the builder's memory while the editor is proved, before its
 * model moves to `@plitzi/sdk-shared` and its store to the platform (the RFC's phase 1a). One set of words: a sketch is
 * the open surface; its pages are its root layers; a page holds objects, each an element kind of the space.
 */

/** What an object of a page is: the element kind it will become, and a shape — a box the space's design paints. */
export const SKETCH_OBJECT_KINDS = ['heading', 'text', 'button', 'image', 'shape'] as const;

export type SketchObjectKind = (typeof SKETCH_OBJECT_KINDS)[number];

/** A box on the page, in CSS pixels of the page: where it sits, how large it is, how it is turned. */
export type SketchBox = { x: number; y: number; width: number; height: number; rotation: number };

/** How an object looks beyond the classes it names: what the floating bar changes. */
export type SketchLook = {
  /** A colour: a token of the space (`var(--primary)`) or a value picked by hand. */
  fill?: string;
  color?: string;
  fontSize?: number;
  radius?: number;
};

export type SketchObject = SketchBox & {
  id: string;
  kind: SketchObjectKind;
  /** Its order in the page: higher is on top. */
  z: number;
  /** What it says (a heading, a text, a button) or shows (an image's address). */
  text: string;
  /** The space's classes it wears, as an element's `styleSelectors.base`. */
  classes: string;
  look: SketchLook;
};

/** A page of the sketch: a root layer, at its place on the sketch, at a width. */
export type SketchPage = {
  id: string;
  title: string;
  /** Where it sits on the sketch. */
  x: number;
  y: number;
  width: number;
  height: number;
  objects: SketchObject[];
};

export type Sketch = { id: string; title: string; pages: SketchPage[] };

/** What is selected: a page, and the objects of it picked. */
export type SketchSelection = { pageId: string; objectIds: string[] } | undefined;
