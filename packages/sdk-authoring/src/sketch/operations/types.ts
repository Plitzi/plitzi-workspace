import type { SketchProblem } from '../problems';
import type { SketchSpace } from '../space';
import type {
  Sketch,
  SketchArrangement,
  SketchAuthor,
  SketchBox,
  SketchIntents,
  SketchLook,
  SketchObjectKind,
  SketchPage,
  SketchPageSource,
  SketchPicture,
  SketchShape
} from '@plitzi/sdk-shared/sketch';

/** Where a new layer or object goes beside one already there, `gap` apart (24 when not said). */
export type SketchPlacement = { beside: string; side: 'below' | 'above' | 'right' | 'left'; gap?: number };

/** What an object's fields may be set to; `null` takes a field away. */
export type SketchObjectFields = {
  name?: string | null;
  text?: string | null;
  placeholder?: string | null;
  picture?: SketchPicture | null;
  src?: string | null;
  alt?: string | null;
  shape?: SketchShape | null;
  component?: { id: string; props: Record<string, unknown> } | null;
  classes?: string[] | null;
  linkTo?: string | null;
  hidden?: boolean;
  locked?: boolean;
};

/** A look changed: each property set, or taken away with `null`. */
export type SketchLookPatch = { [Key in keyof SketchLook]?: SketchLook[Key] | null };

export type SketchNewObject = SketchObjectFields & {
  type: 'object';
  kind: SketchObjectKind;
  id?: string;
  /** The layer it goes in; the page when not said. */
  parentId?: string;
  box?: Partial<SketchBox>;
  place?: SketchPlacement;
  look?: SketchLook;
  intents?: SketchIntents;
};

export type SketchNewLayer = {
  type: 'layer';
  id?: string;
  parentId?: string;
  name?: string;
  box?: Partial<SketchBox>;
  place?: SketchPlacement;
  arrangement?: SketchArrangement;
  look?: SketchLook;
  /** Layers and objects of the same parent moved into it: "make a layer of these". Its box is theirs when not said. */
  members?: string[];
  intents?: SketchIntents;
};

/** One change to a sketch, by id, in the words a person would use. */
export type SketchOperation =
  | { op: 'updateSketch'; title: string }
  | {
      op: 'addPage';
      id?: string;
      title: string;
      width?: number;
      height?: number;
      x?: number;
      y?: number;
      note?: string;
      source?: SketchPageSource;
    }
  | {
      op: 'updatePage';
      pageId: string;
      title?: string;
      note?: string | null;
      x?: number;
      y?: number;
      width?: number;
      height?: number;
      /** A token's value tried on this page, or `null` to stop trying it. */
      tries?: Record<string, string | null>;
    }
  | { op: 'duplicatePage'; pageId: string; id?: string; title?: string }
  | { op: 'deletePage'; pageId: string }
  | { op: 'add'; pageId: string; node: SketchNewObject | SketchNewLayer }
  | {
      op: 'update';
      pageId: string;
      id: string;
      /** The version read: a write against an older one is refused. */
      version?: number;
      box?: Partial<SketchBox>;
      look?: SketchLookPatch;
      fields?: SketchObjectFields;
      arrangement?: SketchArrangement;
      intents?: Record<string, string | null>;
    }
  | { op: 'reparent'; pageId: string; id: string; parentId: string; version?: number }
  | { op: 'order'; pageId: string; id: string; to: 'front' | 'back' | 'forward' | 'backward'; version?: number }
  | { op: 'duplicate'; pageId: string; ids: string[] }
  | { op: 'delete'; pageId: string; ids: string[] }
  | { op: 'addNote'; id?: string; text: string; x: number; y: number; width?: number; height?: number }
  | { op: 'updateNote'; id: string; text?: string; x?: number; y?: number; width?: number; height?: number }
  | { op: 'deleteNote'; id: string }
  | {
      op: 'addReference';
      id?: string;
      title: string;
      picture: SketchPicture;
      x: number;
      y: number;
      width?: number;
      height?: number;
    }
  | { op: 'updateReference'; id: string; title?: string; x?: number; y?: number; width?: number; height?: number }
  | { op: 'deleteReference'; id: string }
  | { op: 'addFlow'; id?: string; name: string; startPageId: string; pageIds?: string[] }
  | { op: 'updateFlow'; id: string; name?: string; startPageId?: string; pageIds?: string[] }
  | { op: 'deleteFlow'; id: string };

/** A sketch with its pages, as a batch of operations reads and leaves it. */
export type SketchState = { sketch: Sketch; pages: Record<string, SketchPage> };

export type SketchWriteContext = {
  space: SketchSpace;
  /** The pictures the sketch keeps, by id. */
  pictures: ReadonlySet<string>;
  author: SketchAuthor;
  /** A person is told and not stopped, but for what a sketch is made of; an agent is held to it all. */
  writer: 'person' | 'agent';
  now: number;
  /** A new id, a letter first: the caller's, so a test or a replay names things the same each time. */
  newId: (prefix: string) => string;
};

/** What a batch did: the sketch and pages after it, what to write, and what it said back. */
export type SketchWriteResult =
  | {
      ok: true;
      state: SketchState;
      /** The pages to write, and the ones to delete. */
      written: string[];
      deleted: string[];
      sketchChanged: boolean;
      /** What each operation did that it did not say: where something landed, how large it came out. */
      answers: string[];
      /** What is still wrong where the batch wrote — a person's to fix or mark intended; never what blocked it. */
      problems: SketchProblem[];
    }
  | { ok: false; problems: SketchProblem[] };
