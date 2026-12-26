import { z } from 'zod';

import { environment } from './environment';
import { RefusedCall } from '../../helpers/refusal';
import { closedInput } from '../operations/closed';

import type { Space } from '../../helpers';
import type { ResourceProxy } from '../../proxy';
import type { PreviewClient, ScreenshotClient, ScreenshotImage } from '../../types';
import type { Env, Persisters } from '../../types';
import type { McpUiToolMeta } from '@modelcontextprotocol/ext-apps';
import type { CallToolResult } from '@modelcontextprotocol/server';
import type { AgentSpace, SSRCommentQuery } from '@plitzi/sdk-kernel/types';
import type {
  ActionRunReport,
  Environment,
  SpaceDomainRelease,
  SpaceMaintenanceOutcome,
  SpaceMaintenanceStatus,
  SpaceReleaseOutcome,
  SpaceReleases
} from '@plitzi/sdk-shared';
import type { SpaceActivityPage, SpaceActivityQuery } from '@plitzi/sdk-shared/activity';
import type {
  BranchComparison,
  BranchOutcome,
  BranchRefusal,
  BranchSummary,
  MergeChoice,
  WorkingPlace
} from '@plitzi/sdk-shared/branches';
import type {
  CommentContext,
  CommentPerson,
  CommentStatus,
  CommentThread,
  CommentWrite
} from '@plitzi/sdk-shared/comments';
import type {
  DecisionNote,
  DecisionWriteOutcome,
  DeliveryNotes,
  DeliveryNotesOutcome,
  SpaceDelivery
} from '@plitzi/sdk-shared/handover';
import type { ReviewRequestOutcome, ReviewStatus, VersionReview } from '@plitzi/sdk-shared/reviews';
import type {
  Sketch,
  SketchIssue,
  SketchOperation,
  SketchPage,
  SketchRefusal,
  SketchSummary,
  SketchUsageRead,
  SketchWriteOutcome
} from '@plitzi/sdk-shared/sketch';
import type { ZodObject, ZodRawShape } from 'zod';

/** Everything a tool needs at call time: the loaded space, the target environment, and the persisters (only the
 *  write tools use them). Built by whoever hosts the tools — the MCP server, or a host calling them in-process — so
 *  a tool's behavior never touches spaceId resolution or adapters directly. `spaceId`, `preview` and `screenshot`
 *  are present only when the host wired them (the visual-preview tools need them). */
export interface ToolContext {
  space: Space;
  env: Env;
  persisters: Persisters;
  spaceId?: number;
  /** The spaces the member behind this connection may reach, its own marked `current` (`authoring.spaces`). */
  spaces?: () => Promise<AgentSpace[]>;
  /** The application the member connected (`Claude`), as the grant names it. */
  client?: string;
  preview?: PreviewClient;
  screenshot?: ScreenshotClient;
  /** Where a rendered widget loads its external resources from, when the host wired one (see `McpOptions.proxy`). Only
   *  plitzi_render uses it: a widget renders inside the host's sandbox, where an undeclared origin cannot be
   *  reached at all. */
  proxy?: ResourceProxy;
  /** Runs one task of the space's functions in the sandbox, for the person behind the connection — when the host
   *  wired it. Only plitzi_try_function uses it. */
  tryFunction?: (task: string, params: Record<string, unknown>) => Promise<ActionRunReport>;
  /** Plays the space's e2e tests on its draft, when the host wired it. Only plitzi_test uses it. */
  runE2eTests?: (ids: readonly string[]) => Promise<{ results: unknown[] } | { notRun: string }>;
  /** The space's render credential, which the browser taking a look's picture presents — when the host wired it. */
  renderCredential?: () => Promise<string | undefined>;
  /** What happened on the space after a cursor, waited for — when the host wired it. Only plitzi_activity uses it. */
  activity?: (query: SpaceActivityQuery) => Promise<SpaceActivityPage>;
  /** The space's comment threads, bound to it and to the member the agent acts for — when the host wired them.
   *  plitzi_comments and plitzi_comment use them, and plitzi_apply to say what waits where it wrote. */
  comments?: {
    /** `forMe`: only the threads assigned to the member the agent acts for, or naming them. */
    list: (query: Omit<SSRCommentQuery, 'forUserId'> & { forMe?: boolean }) => Promise<CommentThread[]>;
    /** Who a message may mention and a thread be assigned to. */
    people: () => Promise<CommentPerson[]>;
    /** How many threads a guest wrote in wait for the team's approval: never listed to an agent till then. */
    awaitingApproval: () => Promise<number>;
    /** The member the agent acts for, when it acts for one: who `me` is. */
    me?: number;
    open: (asked: {
      elementId: string;
      context: CommentContext;
      body: string;
      sketch?: { sketchId: string; pageId: string };
    }) => Promise<CommentWrite>;
    reply: (threadId: string, body: string, internal?: boolean) => Promise<CommentWrite>;
    setStatus: (threadId: string, status: CommentStatus) => Promise<CommentThread>;
    assign: (threadId: string, userId: number | null) => Promise<CommentThread>;
  };
  /** The space's sketches, bound to it and to the member the agent acts for — when the host wired them.
   *  plitzi_sketches reads them; plitzi_sketch writes them, every write held to sdk-authoring as an agent's is. */
  sketches?: {
    list: () => Promise<{ sketches: SketchSummary[]; usage: SketchUsageRead }>;
    read: (
      sketchId: string
    ) => Promise<
      { sketch: Sketch; pages: Record<string, SketchPage>; problems: Record<string, SketchIssue[]> } | undefined
    >;
    create: (title: string, pages: string[]) => Promise<SketchWriteOutcome>;
    write: (sketchId: string, operations: SketchOperation[]) => Promise<SketchWriteOutcome>;
    remove: (sketchId: string) => Promise<{ done: true; pages: number; pictures: number } | SketchRefusal>;
  };
  /** The space's branches, bound to it and to the member the agent acts for — when the host wired them. Only
   *  plitzi_branches uses them. */
  branches?: {
    list: () => Promise<BranchSummary[]>;
    compare: (name: string) => Promise<BranchComparison | BranchRefusal>;
    create: (name: string) => Promise<BranchOutcome>;
    update: (name: string, choices: Readonly<Record<string, MergeChoice>>) => Promise<BranchOutcome>;
    merge: (name: string, asked: { close: boolean; despiteTests?: string }) => Promise<BranchOutcome>;
    remove: (name: string) => Promise<BranchOutcome>;
  };
  /** The space's maintenance, bound to it and to the member the agent acts for — when the host wired it. Only
   *  plitzi_maintenance uses it. */
  maintenance?: {
    status: () => Promise<SpaceMaintenanceStatus[]>;
    begin: (asked: { environment: Environment; message?: string; until?: string }) => Promise<SpaceMaintenanceOutcome>;
    end: (environment: Environment) => Promise<SpaceMaintenanceOutcome>;
  };
  /** The space's reviews, bound to it and to the member the agent acts for — asked for and read, never given. Only
   *  plitzi_reviews uses them. */
  reviews?: {
    list: (query: { place?: WorkingPlace; status?: ReviewStatus }) => Promise<VersionReview[]>;
    request: (asked: {
      place: WorkingPlace;
      revision?: number;
      reviewers?: string[];
      note?: string;
    }) => Promise<ReviewRequestOutcome>;
  };
  /** The space's deliveries and a snapshot's notes, written for the person who delivers it. Only plitzi_deliveries
   *  uses them. */
  deliveries?: {
    list: () => Promise<SpaceDelivery[]>;
    notes: (version: { environment: string; revision: number }) => Promise<DeliveryNotes>;
    write: (asked: { environment: string; revision: number; notes: string }) => Promise<DeliveryNotesOutcome>;
  };
  /** The space's decisions, read and written for the person the agent acts for. Only plitzi_decisions uses them. */
  decisions?: {
    list: () => Promise<DecisionNote[]>;
    write: (asked: {
      id?: string;
      title: string;
      body: string;
      about?: { pageId?: string; elementId?: string };
    }) => Promise<DecisionWriteOutcome>;
  };
  /** The space's releases, bound to it and to the member the agent acts for — when the host wired them. Only
   *  plitzi_releases, plitzi_publish and plitzi_rollback use them. */
  releases?: {
    domains: () => Promise<SpaceDomainRelease[]>;
    history: (domain: string) => Promise<SpaceReleases>;
    publish: (asked: {
      domain: string;
      environment: Environment;
      revision?: number;
      deploy?: boolean;
      despiteTests?: string;
    }) => Promise<SpaceReleaseOutcome>;
    rollback: (asked: {
      domain: string;
      to?: { environment: Environment; revision: number };
    }) => Promise<SpaceReleaseOutcome>;
  };
}

/** Build the MCP CallToolResult for an image-returning tool: a text meta block followed by one image block per
 *  PNG, so a vision-capable agent (or MCP client) sees the render directly. */
export const imageResult = (images: ScreenshotImage[], meta: unknown): CallToolResult => ({
  content: [
    { type: 'text', text: JSON.stringify(meta) },
    ...images.map(img => ({ type: 'image' as const, data: img.data, mimeType: img.mimeType }))
  ]
});

/** What a tool author writes: identity, the input schema that is the contract sent to the agent, and a typed
 *  `run` (its args are inferred from `inputShape`, so no cast). `access` marks whether it persists — a 'write'
 *  tool can persist (or only preview, with `dryRun`); a 'read' tool never writes. The server advertises it as the
 *  tool's `readOnlyHint`. */
export interface ToolSpec<Shape extends ZodRawShape> {
  name: string;
  title: string;
  description: string;
  inputShape: Shape;
  access: 'read' | 'write';
  /** This tool's input carries the whole operations vocabulary (`plitzi_apply`): the one copy of it a connection lists. */
  carriesOperations?: boolean;
  /**
   * What is LISTED for this tool when another tool on the connection carries the vocabulary: the same input with the
   * operations' fields left out. Its calls are still parsed against `inputShape`, so nothing is checked less.
   */
  compactInputShape?: ZodRawShape;
  /** The tool operates on no space (plitzi_render authors a throwaway one), so the host must NOT resolve a spaceId
   *  or load a space for it — that keeps it callable with no auth, on the public surface. */
  spaceless?: boolean;
  /** The tool reads none of the space's documents (plitzi_activity): the host resolves the space but loads nothing of
   *  it, and the context's `space` is the empty placeholder. A call that waits must not read the whole space first. */
  documents?: false;
  /** MCP Apps: link this tool to an interactive UI resource (a `ui://` HTML page the host renders in a sandboxed
   *  iframe, receiving the tool result). Registered as the tool's `_meta.ui` — see registerAppTool. */
  ui?: McpUiToolMeta;
  run: (input: z.infer<ZodObject<Shape>>, ctx: ToolContext) => unknown;
  /** What the tool still does on a connection that carries NO space (a guest / widgets-only grant): it keeps only
   *  the part that needs none — plitzi_read serves the public documents and says so for the rest. A tool that
   *  defines this stays advertised there; one that does not is not registered at all, so the agent never calls
   *  something that cannot work. */
  runPublic?: (input: z.infer<ZodObject<Shape>>, env: Env) => unknown;
}

/** What the registry holds and the server registers from: the same metadata plus a type-erased `execute` that
 *  validates raw args against the shape and delegates to the typed `run`. Produced by `defineTool`. */
export interface ToolDef {
  name: string;
  title: string;
  description: string;
  inputShape: ZodRawShape;
  access: 'read' | 'write';
  carriesOperations?: boolean;
  compactInputShape?: ZodRawShape;
  spaceless?: boolean;
  documents?: false;
  /** Its input carries the shared `environment` field: the host loads and saves the environment the call names. */
  worksOnEnvironment: boolean;
  ui?: McpUiToolMeta;
  execute: (args: unknown, ctx: ToolContext) => unknown;
  /** Present when the tool degrades to a space-less connection (see ToolSpec.runPublic); its absence is what tells
   *  the host not to advertise the tool there. */
  executePublic?: (args: unknown, env: Env) => unknown;
}

/** Author a tool: give it its metadata, its input shape and a typed `run`. The returned descriptor parses the
 *  raw args against the shape before handing them to `run`, so `run` is fully typed and no cast is needed.
 *  Adding a tool is: call defineTool in its own file and append it to the `tools` registry. */
export const defineTool = <Shape extends ZodRawShape>(spec: ToolSpec<Shape>): ToolDef => {
  const { runPublic } = spec;
  const schema = closedInput(spec.name, spec.inputShape);
  // Said as the protocol's own check says it, which a tool listed without its operations' fields never went through.
  const parse = (args: unknown) => {
    const read = schema.safeParse(args);
    if (!read.success) {
      throw new RefusedCall(`Invalid arguments for ${spec.name}: ${z.prettifyError(read.error)}`, 'bad-value');
    }

    return read.data;
  };

  return {
    name: spec.name,
    title: spec.title,
    description: spec.description,
    inputShape: spec.inputShape,
    access: spec.access,
    carriesOperations: spec.carriesOperations,
    compactInputShape: spec.compactInputShape,
    spaceless: spec.spaceless,
    documents: spec.documents,
    worksOnEnvironment: spec.inputShape.environment === environment,
    ui: spec.ui,
    execute: (args, ctx) => spec.run(parse(args), ctx),
    ...(runPublic ? { executePublic: (args: unknown, env: Env) => runPublic(parse(args), env) } : {})
  };
};
