import type { AIDefinition, AIElementDetail, AIGlobalStyle, ValidationError } from './aiSchema';
import type { Operation } from '../tools/operations';
import type {
  ActionEntry,
  ConnectorEntry,
  DataSaveResult,
  FunctionsSaveResult,
  Schema,
  Style
} from '@plitzi/sdk-shared';

// I/O contracts for the MCP tools (apply / validate / search / read) and the write engine. The runtime logic
// lives under tools/; only the data shapes live here, so a tool file reads as just its behavior.

// --- Shared write result ---

/** The element schema, the style schema and the connectors persist independently (Space model / Style model / one
 *  row per connector), so each has its own optional persister. When one is absent, that store is applied in memory
 *  but reported unsaved. Connectors save and delete a row at a time — a batch touching two of them saves those two
 *  and nothing else. */
export interface Persisters {
  schema?: (schema: Schema) => Promise<void>;
  style?: (style: Style) => Promise<void>;
  saveConnector?: (entry: ConnectorEntry) => Promise<void>;
  deleteConnector?: (connectorId: string) => Promise<void>;
  saveAction?: (entry: ActionEntry) => Promise<void>;
  deleteAction?: (actionId: string) => Promise<void>;
  /** Saves the functions' files whole, against the version the batch read; answers what is wrong where it is. */
  saveFunctions?: (files: Record<string, string>, base: string) => Promise<FunctionsSaveResult>;
  /** Saves the data's files whole, against the version the batch read; answers what is wrong by file. */
  saveData?: (files: Record<string, string>, base: string) => Promise<DataSaveResult>;
  /**
   * Saves the document with its tests changed and nothing else — for a grant that may test (`canTest`) though it may
   * not write: a tester's agent.
   */
  tests?: (schema: Schema) => Promise<void>;
  /** Why this grant may not write the code (`SSRGrant.codeRefusal`): a batch with any of it is refused whole. */
  codeRefusal?: string;
}

export interface Conflict {
  resourceUri: string;
  expectedVersion: string;
  currentVersion: string;
}

export interface ChangedResource {
  uri: string;
  stateVersion: string;
}

/** Full detail of a created/updated element, plus its own uri and stateVersion so a follow-up edit of the same
 *  element can guard with optimistic concurrency without an intermediate read. */
export type WriteElement = AIElementDetail & { uri: string; stateVersion: string };

/** Write result: what changed and the new versions, plus the full detail of every element created/updated (with
 *  its uri + stateVersion) so the caller has that context without a follow-up read. Other resources (pages,
 *  definitions, variables) still report only uri+version — re-read them if needed. */
export interface WriteResponse {
  applied: boolean;
  dryRun?: boolean;
  persisted?: boolean;
  summary: { created: number; updated: number; deleted: number };
  /** What the batch did, read off the space before and after it: a line per change, nothing left unsaid. */
  effects?: string[];
  changed: ChangedResource[];
  elements?: WriteElement[];
  warnings?: string[];
  /** Shorter ways to the same page the batch opened up. Never a reason it was refused. */
  suggestions?: string[];
  /** What to do with them, beside them: offered to the person, never made unasked (`SUGGESTIONS_NOTE`). */
  suggestionsNote?: string;
  errors?: ValidationError[];
  conflict?: { message: string; conflicts: Conflict[] };
}

/** The outcome of applying a batch to the space in memory: counts, which schema(s) changed (so the caller can
 *  persist each independently), the invalidated resource URIs and the refs of the elements it created/updated. */
export interface MutationOutcome {
  created: number;
  updated: number;
  deleted: number;
  staleResources: string[];
  elementRefs: string[];
  errors: ValidationError[];
  changedSchema: boolean;
  changedStyle: boolean;
  /** Ids of the connectors the batch created or updated, and of those it removed — each persists as its own row. */
  changedConnectors: string[];
  deletedConnectors: string[];
  /** The same, for actions: one row each, so a batch writes exactly the ones it touched. */
  changedActions: string[];
  deletedActions: string[];
  /** The functions' files changed: they are saved whole, as one store. */
  changedFunctions: boolean;
  /** The data's files changed: saved whole too, as a store of their own. */
  changedData: boolean;
}

// --- plitzi_apply ---

export interface ApplyInput {
  environment?: string;
  dryRun?: boolean;
  expectedResourceVersions?: Record<string, string>;
  operations: Operation[];
}

// --- what a batch's check answers (draftBatch, lintDraft): refused, warned of, suggested ---

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: string[];
  /** Shorter ways to the same page the batch would open up — a layout, a component, an element's own content. */
  suggestions?: string[];
  /** What to do with them, beside them: offered to the person, never made unasked (`SUGGESTIONS_NOTE`). */
  suggestionsNote?: string;
}

// --- plitzi_search ---

export interface SearchInput {
  query: string;
  filters?: { type?: string; pageRef?: string };
  /** 'detail' inlines each hit's full props/style so an edit needs no follow-up read. */
  include?: 'detail';
  /** Max element hits to return in this page (default 50). */
  limit?: number;
  /** Element hits to skip before this page (default 0). */
  offset?: number;
}

export interface SearchHit {
  pageRef: string;
  ref: string;
  uri: string;
  pageUri: string;
  stateVersion: string;
  parentRef?: string;
  /** Ancestor labels from the page down to and including this element. */
  path: string[];
  label: string;
  type: string;
  matches: string[];
  /** The element whole, but for the CSS it shares with others: `resolvedStyles` and `globalStyles`, beside the hits. */
  detail?: Omit<AIElementDetail, 'resolvedStyle' | 'globalStyles'>;
}

export interface SearchPageHit {
  ref: string;
  uri: string;
  stateVersion: string;
  label: string;
  slug: string;
  matches: string[];
}

export interface SearchResponse {
  results: SearchHit[];
  /** Total element hits matching the query across all pages, before offset/limit. */
  total: number;
  /** Element hits skipped before this page (echoes the request's offset, defaulted). */
  offset: number;
  /** Page size applied to element hits (echoes the request's limit, defaulted). */
  limit: number;
  /** The offset to pass next to fetch the following page. Present only while more hits remain past this page. */
  nextOffset?: number;
  /** With `include: 'detail'`: the CSS of every class the hits wear, once each, by its ref (`detail.style`). */
  resolvedStyles?: Record<string, AIDefinition>;
  /** With `include: 'detail'`: the global styles that also affect them, by the type each applies to. */
  globalStyles?: AIGlobalStyle[];
  /** Style definitions whose ref matches the query, with their full CSS — so finding a class by name closes the
   *  loop to its style without a separate read. Present only when at least one definition matches. */
  definitions?: AIDefinition[];
  /** Pages whose name or slug matches the query (element hits never include pages). Each carries the page uri +
   *  stateVersion, ready to open or edit. Present only when at least one page matches. */
  pages?: SearchPageHit[];
}

// --- plitzi_read ---

export interface ReadInput {
  uris: string[];
}

export interface ReadHit {
  uri: string;
  stateVersion?: string;
  data?: unknown;
  error?: string;
  message?: string;
  hint?: string;
}

export interface ReadResponse {
  results: ReadHit[];
}
