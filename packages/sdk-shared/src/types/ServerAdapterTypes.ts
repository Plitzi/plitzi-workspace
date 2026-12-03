import type { Environment } from './CommonTypes';

export type SSRRscData = {
  /** Per-element server data keyed by schema element ID. Each element reads its own slice via its id prop. */
  serverData?: Record<string, unknown>;
};

/**
 * Which published version of a space is asking.
 *
 * Absent, or `main`, means the draft — the document the builder edits. Present means a page PUBLISHED at that
 * revision, which must read the private documents it was published against: a page shipped yesterday running whatever
 * the action says today, or reading through a manifest since pointed at a different API, is the discrepancy
 * versioning exists to remove.
 *
 * `revision: 0` in a published environment is a domain that follows it (a deployment row's `null` revision): it is
 * that environment's LATEST revision — the one its page is drawn from — and never the draft. The server resolves it to
 * that revision before asking the space for anything (`withSpaceReads`, with `space.latestRevision`): reading 0 as
 * `main` would run the draft's code on a published page.
 *
 * One type for actions and connectors, because it is one concept: a version of a space.
 */
export type SpaceRevision = { environment: Environment; revision: number };
