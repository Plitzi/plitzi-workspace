import type { ValidationError } from './aiSchema';
import type { Operation } from '../tools/operations';
import type { Environment } from '@plitzi/sdk-shared';
import type { RefusalCode } from '@plitzi/sdk-shared/refusals';

// Shared I/O for the draft-preview path. Lives on the MCP side (it references the MCP write vocabulary and
// error shape); the SSR endpoint that renders a draft and the MCP tools that request one both import it here,
// so the dependency runs one way (ssr → mcp) with no cycle.

export type PreviewRequestBody = {
  spaceId: number;
  /** The environment rendered: `main`, the draft, when none is said. */
  environment?: Environment;
  /** A branch of it, by name: its documents, over the environment's code and data. */
  branch?: string;
  /**
   * A published revision of `environment` to render instead of its latest. Ignored for `main`, which has no revisions — it is
   * the draft. Asked for when what is shown has to be one exact version: a reviewed one, rather than whatever was
   * published after the review.
   */
  revision?: number;
  pageRef?: string;
  /** The values of the page's route parameters — `{ spaceId: "42" }` for a page at `:spaceId` — each one required. */
  routeParams?: Record<string, string>;
  operations?: Operation[];
  /**
   * Whether the response should carry the rendered HTML. Default true.
   *
   * Rendering it is the expensive half of a preview, and a caller on the way to a screenshot does not read it:
   * the browser fetches the same draft at `?__pt=<token>` and renders it again. `false` asks for the token and
   * the page path only — one server render instead of two. An older SSR ignores the field and still renders,
   * which costs time but never correctness.
   */
  includeHtml?: boolean;
  /**
   * What the token minted for this preview is FOR.
   *
   * `once` — the default — is the capture path: the browser opens the URL, the render happens, the token is spent.
   * `session` is somebody iterating: the URL keeps working until it expires, the draft follows them from page to
   * page, and their refreshes are neither billed nor cached. Ask for a session only when a person is going to look
   * at it, and end it with `DELETE` when they stop. `tests` is a session a test runner plays: the same, and its pages
   * carry the space's state bridge (`window.__plitzi`) with no panel or badge, so a journey sets and reads the state.
   */
  mode?: 'once' | 'session' | 'tests';
};

export type PreviewResult =
  // `html` is empty when the request asked for `includeHtml: false` — the token and the path are what it wanted.
  | {
      ok: true;
      token?: string;
      pagePath: string;
      html: string;
      stateVersion: string;
      /**
       * The HTTP status the page answers at that address: 404 when its `notFound` holds, 503 for a page drawn in
       * another's place. Absent when nothing was rendered to know it (`includeHtml: false`), where it is the usual 200.
       */
      status?: number;
      expiresInMs?: number;
      /**
       * Set when the page is for signed-in visitors alone. A preview is drawn as a signed-out visitor sees it, so what
       * it shows at that address is what they are sent to — said beside it, never passed off as the page.
       */
      signedInOnly?: true;
    }
  | { ok: false; error: RefusalCode; message: string; errors?: ValidationError[] };

/** How the MCP tools reach the renderer. The consumer injects an implementation (an HTTP client to the SSR
 *  `/preview` endpoint, or an in-process call when co-located); absent means preview is not wired. */
export type PreviewClient = {
  render: (body: PreviewRequestBody) => Promise<PreviewResult>;
};
