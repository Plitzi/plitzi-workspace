import type { Environment } from './CommonTypes';

export type SSRRscData = {
  /** Per-element server data keyed by schema element ID. Each element reads its own slice via its id prop. */
  serverData?: Record<string, unknown>;
  /**
   * The page server's alone, never sent to a browser: the server elements a kept shell is drawn without, each inside a
   * boundary of its own while the shell is drawn and each visit resumes it — React leaves at the nearest boundary what
   * waits. What leaves the server is the page as one render without them (`spliceBranches`): a boundary in the browser
   * hydrated its content after the rest of the page, whose effects had moved the stores it reads by then.
   */
  drawnApart?: string[];
  /**
   * The page server's alone, never sent to a browser: the server elements that failed for this page — their service
   * down or erroring (5xx, 408, 429, no answer), or `slow`, answering nothing within what a section is given — never one
   * that refused its visitor, nor one whose service answered the request (another 4xx: the record not there).
   * What draws the space's unavailable page in the page's place, where an essential one failed (`isEssentialServerElement`).
   */
  failed?: { id: string; slow: boolean }[];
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
