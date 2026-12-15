import type { SketchProblem } from '../problems';
import type { SketchSpace } from '../space';
import type { Sketch, SketchAuthor, SketchPage } from '@plitzi/sdk-shared/sketch';

export type {
  SketchLookPatch,
  SketchNewLayer,
  SketchNewObject,
  SketchObjectFields,
  SketchOperation,
  SketchPlacement
} from '@plitzi/sdk-shared/sketch';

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
      /** The pages to write, as they are after the batch. */
      written: string[];
      /**
       * The pages the sketch had that the batch deleted — one made again under its id is written as well, and one the
       * batch both made and deleted is in neither.
       */
      deleted: string[];
      sketchChanged: boolean;
      /** What each operation did that it did not say: where something landed, how large it came out. */
      answers: string[];
      /** What is still wrong where the batch wrote — a person's to fix or mark intended; never what blocked it. */
      problems: SketchProblem[];
    }
  | { ok: false; problems: SketchProblem[] };
