import type { Schema, Style } from '../types';

/**
 * A project's space put back on Plitzi as the space's draft (docs/en/projects-from-spaces.md): what `plitzi space push` sends
 * to `PUT /spaces/:spaceId/import`, and what it is answered. The way back of `SpaceExport` — one shape for both ends.
 */

export const SPACE_IMPORT_FORMAT = 1;

export type SpaceImport = {
  format: typeof SPACE_IMPORT_FORMAT;
  /** The space as the project authors it: the two documents the draft is made of, replaced whole. */
  documents: { schema: Schema; style: Style };
  /**
   * Every server action the project keeps, and every connector: the space's become exactly these. Left out, the project
   * keeps none of its own, and the space's are left as they are.
   */
  actions?: { identifier: string; name: string; document: unknown }[];
  connectors?: { identifier: string; name: string; manifest: unknown }[];
  /**
   * The draft the project was last given or last pushed (`SpaceExport.draft`): the push is refused when the space's has
   * moved on since. `null` for a project that never had one — refused unless the space is still as it was created.
   */
  base: string | null;
  /** Replace the draft whatever it holds now. */
  force: boolean;
  /**
   * Where it goes: the draft when left out, or a branch of it, by name — a draft of its own that carries the design
   * alone, so a push there sends the actions and connectors the draft has, or leaves them out.
   */
  branch?: string;
};

/** Why a push was not taken, before anything was checked: the draft is not the one the project knows. */
/**
 * `NOT_ON_A_BRANCH`: a push to a branch carries what only the draft keeps — actions, connectors or flags that differ
 * from the draft's — and is refused whole.
 */
export type SpaceImportRefusalCode = 'DRAFT_MOVED' | 'DRAFT_NOT_EMPTY' | 'NOT_ON_A_BRANCH';

export type SpaceImportResult =
  /**
   * Taken: `draft` is what the project knows from now on; `changed` false when it already was the space's draft.
   * `unled`: the addresses pages had before it and that nothing leads from now, for the project to redirect.
   */
  | { ok: true; changed: boolean; draft: string; unled?: string[] }
  | { ok: false; refusal: { code: SpaceImportRefusalCode; error: string } }
  /** Not taken: what is wrong with what was sent, each problem where it is. */
  | { ok: false; problems: string[] };
