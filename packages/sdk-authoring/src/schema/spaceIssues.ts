import { authoringCodeEntry, plainWordsOf } from './codes';
import { FIXABLE_CODES } from './lint';

import type { Suggestion } from './advice';
import type { PlainWords } from './codes';
import type { SchemaValidationError } from '@plitzi/sdk-schema';

/** One thing the space would render wrong, as every surface lists it — the builder's Space check, an agent's read. */
export type SpaceIssue = {
  code: string;
  message: string;
  /** The element it is about, to be taken to; null for one that belongs to the whole space. */
  elementId: string | null;
  /** Settled by `fixSpace` without asking anything: the issue has only one reading. */
  fixable: boolean;
  /** What to write instead, from the row of the code it was raised with; null for a structural code with no row. */
  fix: string | null;
  /** The same in plain words, for somebody who builds by hand; null for a code only code meets. */
  plain: PlainWords | null;
};

/** A shorter way to the same page — not a problem: the space renders as written. */
export type SpaceSuggestion = {
  code: string;
  message: string;
  /** The elements it is about — the copies, the buttons. */
  elementIds: string[];
  /** How many elements taking it would save. */
  saves: number;
  /** The short way, from the row of its code. */
  fix: string | null;
  /** The same in plain words, for somebody who builds by hand; null for a code only code meets. */
  plain: PlainWords | null;
};

/** `errors` render broken (publishing is refused while there is one), `warnings` most likely not as meant. */
export type SpaceIssues = { errors: SpaceIssue[]; warnings: SpaceIssue[]; suggestions: SpaceSuggestion[] };

/** A validator's or the linter's problem as the surfaces list it: with its element, whether it fixes itself, and its fix. */
export const toSpaceIssue = ({ code, message, elementId }: SchemaValidationError): SpaceIssue => ({
  code,
  message,
  elementId: elementId ?? null,
  fixable: FIXABLE_CODES.has(code),
  fix: authoringCodeEntry(code)?.fix ?? null,
  plain: plainWordsOf(code) ?? null
});

/** A suggestion as the surfaces list it: its elements, what taking it saves, and the short way from its code's row. */
export const toSpaceSuggestion = ({ code, message, elementIds, saves }: Suggestion): SpaceSuggestion => ({
  code,
  message,
  elementIds,
  saves,
  fix: authoringCodeEntry(code)?.fix ?? null,
  plain: plainWordsOf(code) ?? null
});
