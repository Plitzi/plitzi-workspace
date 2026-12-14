import { randomUUID } from 'node:crypto';

import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { registerApps } from './apps';
import {
  createMcpLog,
  emptySpace,
  emptySpaceMessage,
  isCallToolResult,
  noSpaceErrorCode,
  NoSpaceError,
  readOnlyGrantErrorCode,
  ReadOnlyGrantError,
  serverInstructions,
  widgetsOnlyInstructions
} from './helpers';
import { MAINTENANCE_FREEZE_CODE, platformFreeze, writeFreeze } from './maintenanceFreeze';
import { proxyForTool } from './proxy';
import { registerResources } from './resources';
import { tools } from './tools';
import { maintenanceTool } from './tools/maintenance';

import type { Space } from './helpers';
import type { ResourceProxy } from './proxy';
import type { Persisters, ToolContext, ToolDef } from './tools';
import type { PreviewClient, ScreenshotClient } from './types';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import type { SSRAdapters, ServerLogger, SSRGrant, SSRWriteContext } from '@plitzi/sdk-kernel/types';
import type { Environment } from '@plitzi/sdk-shared';

/** The package's version, written in by the build's `define`. Declared beside its one use rather than as a global, so
 *  this file still compiles where another package's typecheck reads it from source. */
declare const VERSION: string;

/** The MCP service is stateless: every request resolves its own `spaceId` (from the request JWT) and reads the
 *  space fresh through the adapters — schema and style are two documents, read/written independently. The spaceId
 *  is resolved once per request, up front, because it decides what this connection IS: with a space, the full
 *  editing server; without one (no auth, a guest connection, a widgets-only grant), a widget server that offers
 *  only what works there. The space documents themselves still load lazily — the handshake and the listings never
 *  touch the store. */
export interface McpServerContext {
  adapters: SSRAdapters;
  getGrant: () => Promise<SSRGrant | undefined>;
  /** How a look (plitzi_look, plitzi_apply's `look`) reaches the renderer. Absent → it refuses with `not-allowed`, so an
   *  MCP-only deployment without a renderer still runs every other tool. */
  preview?: PreviewClient;
  /** The dedicated browser service a look takes an image or an accessibility outline with. Absent → a look answers
   *  the HTML, and says so. */
  screenshot?: ScreenshotClient;
  /** Structured request-log sink. When set, every tool call and resource read emits an McpLogEvent to it (the
   *  consumer renders them); otherwise logging falls back to the console when MCP_DEBUG=1. */
  logger?: ServerLogger;
  /** May the plitzi_render view paint from tool arguments the host is still streaming (see
   *  `McpOptions.renderStreaming`)? Defaults to true. */
  renderStreaming?: boolean;
  /** Where a rendered widget loads everything external from (see `McpOptions.proxy`). It reaches two places: the render
   *  tool, which rewrites the URLs the agent authored, and the App's CSP, which declares the origin those URLs
   *  point at. Absent → neither happens, and a widget's resources load only where the host allows their origin. */
  proxy?: ResourceProxy;
}

// The MCP tools only ever operate on the active-editing environment.
const MCP_ENV: Environment = 'main';

const asText = (data: unknown): CallToolResult => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });

export const createMcpServer = async ({
  adapters,
  getGrant,
  preview,
  screenshot,
  logger,
  renderStreaming = true,
  proxy
}: McpServerContext): Promise<McpServer> => {
  const log = createMcpLog(logger);
  // What this connection reaches, resolved once for the whole request. A token that cannot be verified is not an
  // error here — it is simply a connection with no space, which is a supported way to use this server.
  const grant = await getGrant().catch(() => undefined);
  // A space is reached through a member's consent alone. A site's credential — the `render` token every published page
  // embeds, a self-hosting `host` key — names a space too, but what is here is its draft, its functions' source, its
  // private data and who edits it: none of that is a site's to read. It is a connection with no space.
  const spaceId = grant?.scope === 'agent' ? grant.spaceId : undefined;
  const hasSpace = spaceId !== undefined;
  const requireSpaceId = (): number => {
    if (spaceId === undefined) {
      throw new NoSpaceError();
    }

    return spaceId;
  };

  // Reading a space and changing it are different privileges, and the difference is not one this server may infer: a
  // member who consented may have lost the right to edit since. The consumer decides (`grant.canWrite`); this only
  // refuses.
  const requireWritableSpaceId = (): number => {
    const id = requireSpaceId();
    if (!grant?.canWrite) {
      throw new ReadOnlyGrantError(grant?.readOnlyReason);
    }

    return id;
  };

  // The space's tests are written by whoever may say what it must do: every role that writes, and a tester's alone.
  const requireTestableSpaceId = (): number => {
    const id = requireSpaceId();
    if (!grant?.canWrite && !grant?.canTest) {
      throw new ReadOnlyGrantError(grant?.readOnlyReason);
    }

    return id;
  };

  // What an agent reads and writes of the space's draft: the deployment's `adapters.authoring`, each part optional.
  const authoring = adapters.authoring;

  const loadSpace = async (): Promise<Space> => {
    const id = requireSpaceId();
    // The catalog is optional reference data (plugin type semantics); a failure to load it must never block the
    // space read, so it is fetched best-effort and degrades to built-in-only type descriptions. Connectors are
    // read the same way: a deployment that wires no connector adapter still edits pages and styles.
    const [schema, style, catalog, connectors, actions, actionTasks, functions, data, entitlements] = await Promise.all(
      [
        authoring?.schema?.get(id, MCP_ENV),
        authoring?.style?.get(id, MCP_ENV),
        authoring?.components?.(id, MCP_ENV).catch(() => undefined),
        authoring?.connectors?.list(id).catch(() => undefined),
        authoring?.actions?.list(id).catch(() => undefined),
        authoring?.actions?.tasks?.(id).catch(() => undefined),
        authoring?.functions?.get(id).catch(() => undefined),
        authoring?.data?.get(id).catch(() => undefined),
        authoring?.entitlements?.(id).catch(() => undefined)
      ]
    );
    if (!schema || !style) {
      throw new Error(emptySpaceMessage);
    }

    return {
      schema,
      style,
      catalog,
      connectors: connectors ?? [],
      actions: actions ?? [],
      actionTasks,
      ...(functions ? { functions } : {}),
      ...(data ? { data } : {}),
      ...(entitlements ? { entitlements } : {})
    };
  };

  // Every write in the server funnels through these four, which is why the check lives here rather than in each
  // tool: a tool that forgot to ask is the bug this arrangement makes impossible.
  const saveSchema = authoring?.schema?.save;
  const saveStyle = authoring?.style?.save;
  const saveConnector = authoring?.connectors?.save;
  const deleteConnector = authoring?.connectors?.delete;
  const saveAction = authoring?.actions?.save;
  const deleteAction = authoring?.actions?.delete;
  const saveFunctions = authoring?.functions?.save;
  const tryFunction = authoring?.functions?.try;
  const runE2eTests = authoring?.e2e;
  const saveData = authoring?.data?.save;
  const getActivity = authoring?.activity;
  const comments = authoring?.comments;
  const sketches = authoring?.sketches;
  const getRenderCredential = authoring?.renderCredential;
  const releases = authoring?.releases;
  const reviews = authoring?.reviews;
  const deliveries = authoring?.deliveries;
  const decisions = authoring?.decisions;
  const maintenance = authoring?.maintenance;
  // A stateless server builds itself per request, and a request is one tool call: everything it writes is one batch.
  const requestWrite: SSRWriteContext = {
    userId: grant?.userId,
    batch: randomUUID(),
    ...(grant?.client === undefined ? {} : { client: grant.client })
  };
  // What a call writes under: the request's, with what the person asked for when the agent said it (`reason`) and the
  // comment thread it answers (`threadId`). Read
  // before the tool checks its input; a reason it refuses never reaches a write, since the tool then writes nothing.
  const writeOf = (args: unknown): SSRWriteContext => {
    const reason = isRecord(args) && typeof args.reason === 'string' ? args.reason.trim() : '';
    const threadId = isRecord(args) && typeof args.threadId === 'string' ? args.threadId.trim() : '';

    return { ...requestWrite, ...(reason ? { reason } : {}), ...(threadId ? { threadId } : {}) };
  };
  const persistersFor = (write: SSRWriteContext): Persisters => ({
    schema: saveSchema ? schema => saveSchema(requireWritableSpaceId(), MCP_ENV, schema, write) : undefined,
    style: saveStyle ? style => saveStyle(requireWritableSpaceId(), MCP_ENV, style, write) : undefined,
    saveConnector: saveConnector ? entry => saveConnector(requireWritableSpaceId(), entry) : undefined,
    deleteConnector: deleteConnector ? id => deleteConnector(requireWritableSpaceId(), id) : undefined,
    saveAction: saveAction ? entry => saveAction(requireWritableSpaceId(), entry) : undefined,
    deleteAction: deleteAction ? id => deleteAction(requireWritableSpaceId(), id) : undefined,
    saveFunctions: saveFunctions
      ? (files, base) => saveFunctions(requireWritableSpaceId(), files, base, write)
      : undefined,
    saveData: saveData ? (files, base) => saveData(requireWritableSpaceId(), files, base, write) : undefined,
    tests: saveSchema ? schema => saveSchema(requireTestableSpaceId(), MCP_ENV, schema, write) : undefined
  });

  // Under maintenance an agent writes nothing (`maintenanceFreeze`): asked once per request, before its first write.
  let freeze: Promise<string | undefined> | undefined;
  const frozen = (): Promise<string | undefined> =>
    (freeze ??= writeFreeze(spaceId !== undefined && maintenance ? () => maintenance.status(spaceId) : undefined));

  // Load the space at most once per request, and only on first read/write — never for the handshake.
  let spacePromise: Promise<Space> | undefined;
  const getSpace = (): Promise<Space> => (spacePromise ??= loadSpace());

  const server = new McpServer(
    { name: 'plitzi-mcp', version: VERSION },
    { instructions: hasSpace ? serverInstructions : widgetsOnlyInstructions }
  );

  const getChanges = authoring?.changes;
  registerResources(
    server,
    getSpace,
    MCP_ENV,
    log,
    hasSpace,
    getChanges ? query => getChanges(requireSpaceId(), MCP_ENV, query) : undefined
  );

  // Every MCP App's ui:// page. They carry their own script and styles, so they are always registered; the
  // settings are the deployment's, not the connection's, and only change what the page hands the view.
  registerApps(server, { streaming: renderStreaming, proxyEndpoint: proxy?.endpoint });

  // Register every tool straight from the shared registry: identity + input schema + behavior come from each
  // tool's descriptor, so a new tool is picked up here with no per-tool wiring. `signal` ends with the call: a wait
  // the client gave up on is not waited out.
  const toolContext = async (tool: ToolDef, args: unknown, signal: AbortSignal): Promise<ToolContext> => {
    const write = writeOf(args);

    return {
      space: tool.documents === false ? emptySpace() : await getSpace(),
      env: MCP_ENV,
      persisters: persistersFor(write),
      spaceId: requireSpaceId(),
      preview,
      screenshot,
      proxy: proxyForTool(proxy, tool.name),
      ...(tryFunction
        ? { tryFunction: (task, params) => tryFunction(requireWritableSpaceId(), task, params, write) }
        : {}),
      ...(runE2eTests ? { runE2eTests: (ids: readonly string[]) => runE2eTests(requireTestableSpaceId(), ids) } : {}),
      ...(getRenderCredential ? { renderCredential: () => getRenderCredential(requireSpaceId()) } : {}),
      // The agent's own writes are recorded as the MCP's, for the member it acts for (see `SSRWriteContext`).
      ...(getActivity
        ? {
            activity: query => getActivity(requireSpaceId(), query, { userId: grant?.userId, origin: 'mcp' }, signal)
          }
        : {}),
      // Commenting asks what the builder asks of it — to see the space — never a grant that may write its documents.
      ...(comments
        ? {
            comments: {
              // A connection no member made is nobody's "me": asked for its threads, it has none.
              list: ({ forMe, ...query }) =>
                comments.list(requireSpaceId(), MCP_ENV, {
                  ...query,
                  ...(forMe ? { forUserId: grant?.userId ?? -1 } : {})
                }),
              people: () => comments.people(requireSpaceId()),
              awaitingApproval: () => comments.awaitingApproval(requireSpaceId(), MCP_ENV),
              ...(grant?.userId === undefined ? {} : { me: grant.userId }),
              open: asked => comments.open(requireSpaceId(), MCP_ENV, asked, write),
              reply: (threadId, body, internal) =>
                comments.reply(requireSpaceId(), MCP_ENV, threadId, body, write, internal ? { internal } : undefined),
              setStatus: (threadId, status) => comments.setStatus(requireSpaceId(), MCP_ENV, threadId, status, write),
              assign: (threadId, userId) => comments.assign(requireSpaceId(), MCP_ENV, threadId, userId, write)
            }
          }
        : {}),
      // Sketching writes nothing of the space's documents, but it is a write: a read-only connection reads sketches only.
      ...(sketches
        ? {
            sketches: {
              list: () => sketches.list(requireSpaceId()),
              read: sketchId => sketches.read(requireSpaceId(), sketchId),
              create: (title, pages) => sketches.create(requireWritableSpaceId(), title, pages, write),
              write: (sketchId, operations) => sketches.write(requireWritableSpaceId(), sketchId, operations, write),
              remove: sketchId => sketches.remove(requireWritableSpaceId(), sketchId, write)
            }
          }
        : {}),
      // Publishing and rolling back are writes: a read-only connection is refused before the platform is asked, and the
      // platform holds the member the agent acts for to its own rule of who may publish.
      // Maintenance's status is read; beginning and ending it are writes, held as publishing is.
      ...(maintenance
        ? {
            maintenance: {
              status: () => maintenance.status(requireSpaceId()),
              begin: asked => maintenance.begin(requireWritableSpaceId(), asked, write),
              end: environment => maintenance.end(requireWritableSpaceId(), environment, write)
            }
          }
        : {}),
      // Asking for a review and writing delivery notes are writes, held to the member's role on the platform.
      ...(reviews
        ? {
            reviews: {
              list: query => reviews.list(requireSpaceId(), query),
              request: asked => reviews.request(requireWritableSpaceId(), asked, write)
            }
          }
        : {}),
      ...(deliveries
        ? {
            deliveries: {
              list: () => deliveries.list(requireSpaceId()),
              notes: version => deliveries.notes(requireSpaceId(), version),
              write: asked => deliveries.write(requireWritableSpaceId(), asked, write)
            }
          }
        : {}),
      ...(decisions
        ? {
            decisions: {
              list: () => decisions.list(requireSpaceId()),
              write: asked => decisions.write(requireWritableSpaceId(), asked, write)
            }
          }
        : {}),
      ...(releases
        ? {
            releases: {
              domains: () => releases.domains(requireSpaceId()),
              history: (domain: string) => releases.history(requireSpaceId(), domain),
              publish: asked => releases.publish(requireWritableSpaceId(), asked, write),
              rollback: asked => releases.rollback(requireWritableSpaceId(), asked, write)
            }
          }
        : {})
    };
  };

  // A space-independent tool (plitzi_render) must never trigger a spaceId/space load, so it stays callable with no
  // auth: hand it an empty placeholder space instead of resolving the request's. It authors its own throwaway one.
  const spacelessContext = (tool: string): ToolContext => ({
    space: emptySpace(),
    env: MCP_ENV,
    persisters: persistersFor(requestWrite),
    preview,
    screenshot,
    proxy: proxyForTool(proxy, tool)
  });

  // What a tool does on THIS connection: its own behavior when a space is attached; its public one (or nothing at
  // all, so it is never advertised) when none is.
  const behaviorOf = (tool: ToolDef): ((args: unknown, signal: AbortSignal) => unknown) | undefined => {
    if (tool.spaceless) {
      return args => tool.execute(args, spacelessContext(tool.name));
    }

    if (hasSpace) {
      return async (args, signal) => tool.execute(args, await toolContext(tool, args, signal));
    }

    return tool.executePublic ? args => tool.executePublic?.(args, MCP_ENV) : undefined;
  };

  // What this connection lists: a tool with nothing to do here (one that needs a space, on a guest grant) never appears.
  const listed = tools.flatMap(tool => {
    const behavior = behaviorOf(tool);

    return behavior ? [{ tool, behavior }] : [];
  });
  // The operations vocabulary is listed once: by the tool that carries it when it is here, so the others name their
  // operations' types only. Without it (a guest connection lists plitzi_render alone) each keeps its whole schema.
  const operationsCarried = listed.some(({ tool }) => tool.carriesOperations);

  for (const { tool, behavior } of listed) {
    const run = async (args: unknown, { signal }: { signal: AbortSignal }) => {
      const start = performance.now();
      try {
        // Ending a space's maintenance is the one write its own maintenance lets through; the deployment's lets none.
        if (tool.access === 'write' && hasSpace) {
          const refused = tool.name === maintenanceTool.name ? platformFreeze() : await frozen();
          if (refused !== undefined) {
            log.toolCall(tool.name, args, performance.now() - start);

            return asText({ error: MAINTENANCE_FREEZE_CODE, message: refused });
          }
        }

        const result = await behavior(args, signal);
        log.toolCall(tool.name, args, performance.now() - start);

        return isCallToolResult(result) ? result : asText(result);
      } catch (error) {
        log.toolCall(tool.name, args, performance.now() - start, error);
        // A connection with no space is a state, not a failure: hosts render a failed tool call as "cannot connect
        // to this server", which tells the user their integration is broken when it is merely a guest grant. Said
        // as a plain result instead, so the agent reads it and the user is not misled.
        if (error instanceof NoSpaceError) {
          return asText({ error: noSpaceErrorCode, message: error.message });
        }

        // Same reasoning: a read-only bearer is a state of the connection, not a broken server.
        if (error instanceof ReadOnlyGrantError) {
          return asText({ error: readOnlyGrantErrorCode, message: error.message });
        }

        throw error;
      }
    };

    const config = {
      title: tool.title,
      description: tool.description,
      inputSchema: operationsCarried && tool.compactInputShape ? tool.compactInputShape : tool.inputShape,
      // A host may run a tool that only reads without asking the person first; one that writes, it should ask.
      annotations: { readOnlyHint: tool.access === 'read' }
    };
    if (tool.ui) {
      // MCP Apps: advertise the interactive view (its ui:// resource is always registered — see registerRenderApp).
      // registerAppTool also mirrors the URI onto the legacy flat `ui/resourceUri` key older hosts still read.
      registerAppTool(server, tool.name, { ...config, _meta: { ui: tool.ui } }, run);
      continue;
    }

    server.registerTool(tool.name, config, run);
  }

  return server;
};
