/**
 * Which of a space's documents a change was made to: its schema, its style, its functions' source, its data, or the
 * instructions the agents that work on it read.
 */
export type ChangeDocument = 'schema' | 'style' | 'functions' | 'data' | 'instructions';

/**
 * Where a change came from: a person in the builder, an agent over MCP, the autofix, a GraphQL client that is not a
 * person, or a writer with nothing to say (a seed, a script).
 */
/** Where a change was made: the builder, an agent over the MCP, the CLI (`plitzi space push`…), the autofix, another
 *  client of the API, or the platform itself. */
export type ChangeOrigin = 'builder' | 'mcp' | 'cli' | 'autofix' | 'api' | 'system';

export const CHANGE_ORIGINS: readonly ChangeOrigin[] = ['builder', 'mcp', 'cli', 'autofix', 'api', 'system'];

/**
 * A save that is a step through the history, not a new edit: the builder undoing or redoing what the person did, or the
 * draft rolled back to a point of its history or a snapshot.
 */
export type ChangeStep = 'undo' | 'redo' | 'rollback';

export const isChangeStep = (value: unknown): value is ChangeStep =>
  value === 'undo' || value === 'redo' || value === 'rollback';

/** The longest `reason` a change keeps: one line a person reads in the activity, never the conversation behind it. */
export const CHANGE_REASON_MAX = 200;

/**
 * Why a write is made, said with it through the REST API (`plitzi … --reason`): kept with the change, the version or the
 * publish it makes. URI-encoded — a header carries Latin-1 alone, and a why is written in the author's own language.
 */
export const CHANGE_REASON_HEADER = 'x-plitzi-reason';

/** A reason read: none, one line to keep, or why it is not one — the words to answer the author with. */
export type ReasonRead = { ok: true; reason?: string } | { ok: false; error: string };

/** A reason as its author gave it (an argument, a field): trimmed, none when empty, refused past one line's length. */
export const readReason = (value: unknown): ReasonRead => {
  if (value === undefined || value === null) {
    return { ok: true };
  }

  if (typeof value !== 'string') {
    return { ok: false, error: 'A reason is text: one line saying why.' };
  }

  const reason = value.trim().replace(/\s+/g, ' ');
  if (reason.length > CHANGE_REASON_MAX) {
    return {
      ok: false,
      error: `A reason is one line of at most ${String(CHANGE_REASON_MAX)} characters; this one has ${String(reason.length)}.`
    };
  }

  return reason ? { ok: true, reason } : { ok: true };
};

/** The header's value for a reason (`CHANGE_REASON_HEADER`). */
export const encodeReason = (reason: string): string => encodeURIComponent(reason);

/** A reason as the header carries it, decoded and read as `readReason` does. */
export const reasonFromHeader = (value: unknown): ReasonRead => {
  if (value === undefined) {
    return { ok: true };
  }

  if (typeof value !== 'string') {
    return { ok: false, error: `Say one reason (${CHANGE_REASON_HEADER}), once.` };
  }

  try {
    return readReason(decodeURIComponent(value));
  } catch {
    return { ok: false, error: `The reason (${CHANGE_REASON_HEADER}) is not URI-encoded text.` };
  }
};

export const isChangeOrigin = (value: unknown): value is ChangeOrigin =>
  CHANGE_ORIGINS.some(origin => origin === value);

/**
 * What one entry is about. Schema: an element (pages and layouts are elements too), a page folder, a schema variable,
 * a setting (`settings.<key>`, `definition.<key>`, the page order `pages`), one of the space's tests or the accounts they
 * play as (`unit/<id>`, `e2e/<id>`, `accounts/<id>`). Style: a class selector, a global style
 * (a bare element selector), an id style, a design token (`<category>/<name>`), a font family, a style setting
 * (`theme`, `mode`). Functions: a file of their source, by its path (`index.ts`, `lib/feed.ts`).
 */
export type ChangeKind =
  | 'element'
  | 'component'
  | 'folder'
  | 'variable'
  | 'flag'
  | 'setting'
  | 'test'
  | 'selector'
  | 'globalStyle'
  | 'idStyle'
  | 'token'
  | 'font'
  | 'keyframes'
  | 'file';

/** One entity that changed, whole, before and after: the field-level difference is derived from the two. */
export type ChangeEntry = {
  kind: ChangeKind;
  id: string;
  op: 'add' | 'remove' | 'update';
  /** Absent on `add`. */
  before?: unknown;
  /** Absent on `remove`. */
  after?: unknown;
};

export type ChangeAuthor = { userId: number | null; name: string };

/** One save that changed something: who, from where, and every entity it touched. */
/** One change a branch brought the draft as it merged: who made it on the branch, through what, when, and what it did. */
export type InheritedChange = {
  /** Its place in the branch's history, as it was. */
  seq: number;
  /** Milliseconds. */
  at: number;
  author: ChangeAuthor;
  origin: ChangeOrigin;
  client?: string;
  reason?: string;
  summary: string;
};

/** The most a merge keeps of what its branch brought, per document: its latest, and how many came before. */
export const INHERITED_CHANGES_MOST = 200;

/**
 * What a branch brought the draft, kept with the change that merged it — never changes of the draft of their own: the
 * merge is the one change the draft holds, and these say who made what of it, on the branch. A branch never merged
 * brings nothing to the draft's history.
 */
export type InheritedChanges = {
  branch: string;
  /** Its latest, at most {@link INHERITED_CHANGES_MOST}, oldest first. */
  changes: InheritedChange[];
  /** How many earlier ones the branch had than `changes` keeps. */
  more: number;
};

export type SpaceChange = {
  spaceId: number;
  environment: string;
  /** Monotonic per space and environment: the timeline's order and the address of a point in it. */
  seq: number;
  /** Milliseconds. */
  at: number;
  document: ChangeDocument;
  author: ChangeAuthor;
  origin: ChangeOrigin;
  /** The MCP client's name, or the builder tab's instance id. */
  client?: string;
  /**
   * Why the change was made, in a line, as its author said it: an agent, what the person asked it for; a person, their
   * own why (`plitzi … --reason`).
   */
  reason?: string;
  /** The comment thread the change was made to answer. */
  threadId?: string;
  /** Undone or redone in the builder: a step back or forth through the person's own edits. */
  step?: ChangeStep;
  /** Everything one request wrote shares it: one builder request, one `plitzi_apply`, one autofix. */
  batch: string;
  entries: ChangeEntry[];
  summary: string;
  /** The entries name what changed but carry no values: the whole change was too large to store as one record. */
  truncated?: boolean;
  /** A merge's: what the branch brought, change by change, by whoever made each there. */
  inherits?: InheritedChanges;
};
