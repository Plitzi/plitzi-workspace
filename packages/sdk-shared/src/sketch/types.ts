/**
 * Sketches (`docs/en/sketches.md`): a space's open surfaces where ideas are composed freely before they are
 * pages. One set of words, the same in the code, the MCP, the CLI, the builder and every doc: a **sketch** holds
 * **pages** (each a root layer: a mockup of one page of the space), **notes** and **references** loose beside them, and
 * **flows** through its pages; a page holds **layers** (what become containers) and **objects** (the space's elements).
 */

/** What an object is: an element kind of the space, a shape (a box its look paints), or a component with its props. */
export const SKETCH_OBJECT_KINDS = [
  'heading',
  'text',
  'button',
  'link',
  'image',
  'icon',
  'input',
  'shape',
  'component'
] as const;

export type SketchObjectKind = (typeof SKETCH_OBJECT_KINDS)[number];

export const isSketchObjectKind = (value: unknown): value is SketchObjectKind =>
  SKETCH_OBJECT_KINDS.some(kind => kind === value);

/** A shape's outline. */
export const SKETCH_SHAPES = ['rectangle', 'ellipse'] as const;

export type SketchShape = (typeof SKETCH_SHAPES)[number];

/**
 * A box, in the coordinates of what holds it — a page's top left for what is on the page, a layer's for what is in it.
 * `rotation` in degrees, clockwise.
 */
export type SketchBox = { x: number; y: number; width: number; height: number; rotation: number };

/**
 * A colour as a sketch keeps it: a token of the space by its name (`primary`, `surface`) — so a page follows the space's
 * design and both schemes — or a value picked by hand (`#1e3a8a`, `rgb(…)`), kept as picked.
 */
export type SketchPaint = string;

export const SKETCH_TEXT_ALIGNS = ['start', 'center', 'end'] as const;

export type SketchTextAlign = (typeof SKETCH_TEXT_ALIGNS)[number];

/** How an object or a layer looks beyond what its kind draws: colours and fonts by the space's names first. */
export type SketchLook = {
  fill?: SketchPaint;
  color?: SketchPaint;
  /** A font of the space by its name (`display`, `body`), or a family. */
  font?: string;
  fontSize?: number;
  fontWeight?: number;
  lineHeight?: number;
  textAlign?: SketchTextAlign;
  radius?: number;
  border?: { width: number; color: SketchPaint };
  /** A shadow of the space by its name, or a CSS shadow. */
  shadow?: string;
  /** 0 to 1. */
  opacity?: number;
};

/** How a layer places what it holds: where each is put (`free`), or itself — in a column, a row or a grid. */
export const SKETCH_ARRANGEMENTS = ['free', 'column', 'row', 'grid'] as const;

export type SketchArrangementMode = (typeof SKETCH_ARRANGEMENTS)[number];

export const SKETCH_ALIGNS = ['start', 'center', 'end', 'stretch'] as const;

export type SketchAlign = (typeof SKETCH_ALIGNS)[number];

export type SketchArrangement =
  | { mode: 'free' }
  | { mode: 'column' | 'row'; gap: number; padding: number; align: SketchAlign }
  | { mode: 'grid'; columns: number; gap: number; padding: number; align: SketchAlign };

/**
 * A picture of the sketch: its bytes are kept apart (the `sketch` collection, never a file and never the space's
 * media), named here with its size as kept and a few hundred bytes of preview drawn while it loads.
 */
export type SketchPicture = { id: string; width: number; height: number; preview: string };

/**
 * What a check of how a page reads or converts is knowingly broken for, by its code: "overlaps the photo on purpose".
 * Shown beside the object; never for what it is made of.
 */
export type SketchIntents = Partial<Record<string, string>>;

/**
 * How a layer or an object follows what holds it — a page, or a free layer — as that is resized, along one axis: it
 * keeps its distance to the `start` (left, top) or to the `end`, keeps `both` and stretches, stays at the `center`, or
 * `scale`s with it. What an arranged layer holds is placed by the layer and follows nothing of its own.
 */
export const SKETCH_ANCHORS = ['start', 'end', 'both', 'center', 'scale'] as const;

export type SketchAnchorSide = (typeof SKETCH_ANCHORS)[number];

/** Its anchor on each axis; one not said is read off where it is (`anchorOf`). */
export type SketchAnchor = { x?: SketchAnchorSide; y?: SketchAnchorSide };

type SketchNodeBase = {
  id: string;
  /** What holds it: its page's id, or a layer's. */
  parentId: string;
  /** What a person or an agent calls it ("hero", "plan card"), kept by the conversion. */
  name?: string;
  box: SketchBox;
  /** Its order in what holds it: higher is on top. */
  z: number;
  /** Raised by every write to it: a write against an older one is refused. */
  version: number;
  hidden?: boolean;
  locked?: boolean;
  intents?: SketchIntents;
  /** How it follows what holds it as that is resized; read off where it is when not said. */
  anchor?: SketchAnchor;
};

/** A box of a page that holds objects and layers: what becomes a container of the space's page. */
export type SketchLayer = SketchNodeBase & { type: 'layer'; arrangement: SketchArrangement; look: SketchLook };

/** An element of the space placed on a page. */
export type SketchObject = SketchNodeBase & {
  type: 'object';
  kind: SketchObjectKind;
  /** What it says: a heading's, a text's, a button's or a link's words; an icon's name; an input's label. */
  text?: string;
  /** An input's placeholder. */
  placeholder?: string;
  /** An image: a picture of the sketch, or one of the space's media by its address. Neither: an empty image. */
  picture?: SketchPicture;
  src?: string;
  /** An image's words for who cannot see it. */
  alt?: string;
  /** A shape's outline. */
  shape?: SketchShape;
  /** A component of the space and its props. */
  component?: { id: string; props: Record<string, unknown> };
  /** The space's classes it wears. */
  classes?: string[];
  look: SketchLook;
  /** The page of the same sketch pressing it goes to, when a flow is played. */
  linkTo?: string;
};

export type SketchNode = SketchLayer | SketchObject;

/** Where a page came from. */
/**
 * What was taken from the space, to tell later what changed on each side: a digest of each element as it was, and each
 * layer's and object's look as drawn then.
 */
export type SketchTaken = { at: number; elements: Record<string, string>; looks: Record<string, string> };

export type SketchPageSource =
  | { kind: 'empty' }
  /** A page of the space, drawn into the sketch. */
  | { kind: 'space-page'; pageId: string; taken: SketchTaken }
  /**
   * A part of a page of the space — a container — the rest of the page drawn around it: where the part sat on its page
   * when taken, and that page's width, to draw the page around it.
   */
  | {
      kind: 'space-part';
      pageId: string;
      elementId: string;
      x: number;
      y: number;
      pageWidth: number;
      pageHeight: number;
      taken: SketchTaken;
    }
  /** A component of the space, drawn into the sketch as it renders: its tree, to be written back to it. */
  | { kind: 'space-component'; componentId: string; taken: SketchTaken }
  /** Another page of a sketch, duplicated. */
  | { kind: 'sketch-page'; pageId: string }
  /**
   * What is put down on the sketch outside every page, loose: one of these a sketch, drawn with no page around it — no
   * ground, no frame, no title — as large as what it holds, and gone once it holds nothing. Never a page of the space.
   */
  | { kind: 'loose' };

/**
 * The widths a page is drawn at — a page per width, each drawn with the space's styles for that breakpoint, and its
 * looks written to that breakpoint of the space's page it is written back to.
 */
export const SKETCH_PAGE_WIDTHS = ['desktop', 'tablet', 'phone'] as const;

export type SketchPageWidth = (typeof SKETCH_PAGE_WIDTHS)[number];

/**
 * How finished a page is drawn: `design`, in the space's tokens and fonts — or a draft, its structure alone:
 * `wireframe` in plain greys, `hand-drawn` in pencil lines and handwriting. The same layers and objects every way,
 * switched back and forth; a draft converts as structure.
 */
export const SKETCH_FIDELITIES = ['design', 'wireframe', 'hand-drawn'] as const;

export type SketchFidelity = (typeof SKETCH_FIDELITIES)[number];

/** How a page is drawn, said in a line. */
export const SKETCH_FIDELITY_SAID: Readonly<Record<SketchFidelity, string>> = {
  design: 'a design',
  wireframe: 'a wireframe',
  'hand-drawn': 'hand-drawn'
};

/** Whether a page is drawn as a draft — a wireframe, or hand-drawn — its structure alone, never its looks. */
export const isSketchDraft = (page: { fidelity?: SketchFidelity }): boolean => (page.fidelity ?? 'design') !== 'design';

/** Who made or last changed something: a member, through an agent's application when one wrote it. */
export type SketchAuthor = { userId: number | null; name: string; client?: string };

/** A page of a sketch: a root layer — a mockup of one page of the space — laid on the sketch beside the others. */
export type SketchPage = {
  id: string;
  sketchId: string;
  title: string;
  /** Where it sits on the sketch. */
  x: number;
  y: number;
  /** Its size, in CSS pixels of the page. */
  width: number;
  height: number;
  breakpoint: SketchPageWidth;
  /** Drawn as a draft — a wireframe, or hand-drawn; a design when not said. */
  fidelity?: SketchFidelity;
  source: SketchPageSource;
  /** Tokens of the space given another value on this page only, by name: what it tries. */
  tries: Partial<Record<string, string>>;
  /** What this page tries, in a sentence ("the darker one, with the table"). */
  note?: string;
  /** Its layers and objects, by id. */
  nodes: Record<string, SketchNode>;
  /** Last made a page of the space: which, when and by whom — what the activity says and the page shows. */
  /** What it was made of the space: a page (`spacePageId`), or a component (`componentId`) — made or updated. */
  converted?: { spacePageId?: string; componentId?: string; at: number; by: SketchAuthor };
  createdBy: SketchAuthor;
  createdAt: number;
  updatedBy: SketchAuthor;
  updatedAt: number;
};

/** Text laid on a sketch, outside its pages, to group and explain them. */
export type SketchNote = { id: string; text: string; x: number; y: number; width: number; height: number; z: number };

/** A picture laid loose on a sketch, outside its pages, to look at while working: never converted. */
export type SketchReference = {
  id: string;
  title: string;
  picture: SketchPicture;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
};

/** Pages of one sketch linked into a navigation to play, from its first. */
export type SketchFlow = { id: string; name: string; startPageId: string; pageIds: string[] };

/** What the top layers and objects of a kept block are held by: the block itself, never a page. */
export const SKETCH_BLOCK_ROOT = 'block';

/**
 * A block kept on a sketch to put down again — what a person selected, whole, as Pizarra keeps a template: its layers
 * and objects as they were, the top ones held by `SKETCH_BLOCK_ROOT` and placed from its top left, its size.
 */
export type SketchBlock = {
  id: string;
  name: string;
  nodes: SketchNode[];
  width: number;
  height: number;
  createdBy: SketchAuthor;
  createdAt: number;
};

/** A sketch: an open surface of a space, one per piece of work. */
export type Sketch = {
  id: string;
  title: string;
  /** Its pages, in their order. */
  pageIds: string[];
  notes: SketchNote[];
  references: SketchReference[];
  flows: SketchFlow[];
  /** Blocks kept to put down again, from its library: none until one is kept. */
  blocks?: SketchBlock[];
  createdBy: SketchAuthor;
  createdAt: number;
  updatedBy: SketchAuthor;
  updatedAt: number;
};

/** A sketch as a list shows it: its title, how many pages and flows, how much of its pictures it keeps. */
export type SketchSummary = Pick<Sketch, 'id' | 'title' | 'createdBy' | 'createdAt' | 'updatedBy' | 'updatedAt'> & {
  pages: number;
  flows: number;
  pictureBytes: number;
};

/**
 * Something wrong with a sketch, as it travels — an API's answer, an adapter's: its code (`sketch-*`, whose rows are
 * `sdk-authoring`'s), where, what, and the intent that passes it when one does.
 */
export type SketchIssue = { code: string; message: string; pageId?: string; nodeId?: string; intended?: string };

/** How much of its plan a space's sketches use: `null` where the plan sets no ceiling. */
export type SketchUsageRead = {
  sketches: number;
  pictureBytes: number;
  allowance: { sketches: number | null; pictureBytes: number | null };
};

/** A sketch write refused: the code it is filed under, and every problem with where and what to write instead. */
export type SketchRefusal = { done: false; reason: string; problems: SketchIssue[] };

/** A sketch write answered: what it did that it did not say, and what still reads wrong where it wrote. */
export type SketchWriteOutcome =
  | {
      done: true;
      sketch: Sketch;
      /** The pages the write changed, as they are now. */
      pages: SketchPage[];
      deletedPages: string[];
      answers: string[];
      problems: SketchIssue[];
    }
  | SketchRefusal;
