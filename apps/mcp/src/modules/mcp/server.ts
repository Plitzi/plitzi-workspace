import { randomUUID } from 'node:crypto';

import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import { McpServer } from '@modelcontextprotocol/server';

import { failureOf } from '@plitzi/sdk-kernel/http';
import { serverLog } from '@plitzi/sdk-kernel/log';
import { placeKey, readWorkingPlace } from '@plitzi/sdk-shared/branches';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { registerApps } from './apps';
import {
  createMcpLog,
  emptySpace,
  emptySpaceMessage,
  isCallToolResult,
  mcpVersion,
  noSpaceErrorCode,
  NoSpaceError,
  codeGrantErrorCode,
  CodeGrantError,
  readOnlyGrantErrorCode,
  ReadOnlyGrantError,
  serverInstructions,
  widgetsOnlyInstructions,
  WorkingEnvironmentError
} from './helpers';
import { RefusedCall } from './helpers/refusal';
import { MAINTENANCE_FREEZE_CODE, platformFreeze, writeFreeze } from './maintenanceFreeze';
import { proxyForTool } from './proxy';
import { registerResources } from './resources';
import { skillsFor } from './skills';
import { tools } from './tools';
import { maintenanceTool } from './tools/maintenance';
import { closedInput } from './tools/operations/closed';

import type { Space } from './helpers';
import type { ResourceProxy } from './proxy';
import type { Persisters, ToolContext, ToolDef } from './tools';
import type { Env, PreviewClient, ScreenshotClient } from './types';
import type { CallToolResult, ServerContext } from '@modelcontextprotocol/server';
import type { SSRAdapters, ServerLogger, SSRGrant, SSRWriteContext } from '@plitzi/sdk-kernel/types';
import type { OpenBranch } from '@plitzi/sdk-shared/branches';
import type { InstructionsDraft } from '@plitzi/sdk-shared/instructions';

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
  /** Whether the request asks for skills, the one thing a space's own are read for (see `asksForSkills`). */
  withSpaceSkills?: boolean;
  /** May the plitzi_render view paint from tool arguments the host is still streaming (see
   *  `McpOptions.renderStreaming`)? Defaults to true. */
  renderStreaming?: boolean;
  /** Where a rendered widget loads everything external from (see `McpOptions.proxy`). It reaches two places: the render
   *  tool, which rewrites the URLs the agent authored, and the App's CSP, which declares the origin those URLs
   *  point at. Absent → neither happens, and a widget's resources load only where the host allows their origin. */
  proxy?: ResourceProxy;
}

// What a call works on when it names nothing — and what every tool without an `environment` reads: the draft.
const DRAFT: Env = { environment: 'main' };

const asText = (data: unknown): CallToolResult => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });

export const createMcpServer = async ({
  adapters,
  getGrant,
  preview,
  screenshot,
  logger,
  withSpaceSkills = false,
  renderStreaming = true,
  proxy
}: McpServerContext): Promise<McpServer> => {
  const log = createMcpLog(logger);
  // What this connection reaches, resolved once for the whole request. A token refused is not an error here — it is
  // simply a connection with no space, which is a supported way to use this server. A token nobody could look up is:
  // answered as no space, an agent at work was told it had none while the database was away.
  const grant = await getGrant().catch((error: unknown) => {
    if ([401, 403].includes(failureOf(error).status)) {
      return undefined;
    }

    throw error;
  });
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

  // The code — functions, actions, connectors — is written by fewer than the design is.
  const requireCodeSpaceId = (): number => {
    const id = requireWritableSpaceId();
    if (grant?.codeRefusal !== undefined) {
      throw new CodeGrantError(grant.codeRefusal);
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

  // The space's open branches, asked at most once per request: what a `branch:<name>` is checked against.
  let openBranches: Promise<OpenBranch[] | undefined> | undefined;
  const branchesOf = (): Promise<OpenBranch[] | undefined> =>
    (openBranches ??= authoring?.branches ? authoring.branches.open(requireSpaceId()) : Promise.resolve(undefined));

  /**
   * What a call works on: its `environment` — the draft, `main`, the only one an agent edits — and, apart from it, a
   * `branch` of that environment, by name. Anything else is refused with what it may write — a published environment,
   * a branch's address given as an environment, a branch not open, a branch's write while its review holds it — never
   * worked on as the draft.
   */
  const workingEnvironmentOf = async (tool: ToolDef, args: unknown): Promise<Env> => {
    const asked = tool.worksOnEnvironment && isRecord(args) ? args : {};
    // One reading of a place for every surface: a branch given as an environment, or a name that is none, is refused.
    const read = readWorkingPlace({ environment: asked.environment, branch: asked.branch });
    if (!read.ok) {
      throw new WorkingEnvironmentError(read.error, [DRAFT.environment]);
    }

    const { environment, branch: name } = read.place;
    if (environment !== DRAFT.environment) {
      throw new WorkingEnvironmentError(
        `environment is "main", the draft — ${JSON.stringify(environment)} is not one an agent edits: change the ` +
          'draft, then publish it (plitzi_releases).',
        [DRAFT.environment]
      );
    }

    if (name === undefined) {
      return DRAFT;
    }

    const branches = await branchesOf();
    const open = (branches ?? []).map(each => each.name);
    const branch = typeof name === 'string' ? branches?.find(each => each.name === name) : undefined;
    if (!branch) {
      throw new WorkingEnvironmentError(
        branches === undefined
          ? 'This deployment keeps no branches: leave `branch` out and work on the draft.'
          : `This space has no open branch ${JSON.stringify(name)}${open.length > 0 ? ` — its open ones are ${open.join(', ')}` : ', and none is open'}. A branch is made in the builder's Branches panel; one merged or removed is gone.`,
        open
      );
    }

    if (branch.underReview && tool.access === 'write' && asked.dryRun !== true) {
      throw new WorkingEnvironmentError(
        `The branch "${branch.name}" is under review (BRANCH_UNDER_REVIEW): read only until its reviewers decide. ` +
          'Wait for the verdict (plitzi_reviews), or ask the person to withdraw the review.',
        open
      );
    }

    return { environment: branch.environment, branch: branch.name };
  };

  // Asked once per request, and never what fails it: a space whose instructions cannot be read is still worked on.
  let instructionsRead: Promise<InstructionsDraft | undefined> | undefined;
  const readInstructions = (id: number): Promise<InstructionsDraft | undefined> =>
    (instructionsRead ??= (authoring?.instructions?.get(id) ?? Promise.resolve(undefined)).catch((error: unknown) => {
      serverLog.error('MCP', `the instructions of space ${String(id)} could not be read`, error);

      return undefined;
    }));

  const loadSpace = async (env: Env): Promise<Space> => {
    const id = requireSpaceId();
    // What describes the space — the plugins' types, the native tasks, the plan — is reference: without it the space is
    // still read, and the log says so. What the space HOLDS is never read as empty because it could not be read: an
    // agent told there are no connectors or functions writes them again, over the ones there.
    const reference = <T>(what: string, read: Promise<T> | undefined): Promise<T | undefined> | undefined =>
      read?.catch((error: unknown) => {
        serverLog.error('MCP', `${what} of space ${String(id)} could not be read`, error);

        return undefined;
      });
    const [schema, style, catalog, connectors, actions, actionTasks, functions, data, instructions, entitlements] =
      await Promise.all([
        authoring?.schema?.get(id, env),
        authoring?.style?.get(id, env),
        reference('the components', authoring?.components?.(id, env)),
        authoring?.connectors?.list(id),
        authoring?.actions?.list(id),
        reference('the tasks', authoring?.actions?.tasks?.(id)),
        authoring?.functions?.get(id),
        authoring?.data?.get(id),
        readInstructions(id),
        reference('the plan', authoring?.entitlements?.(id))
      ]);
    const branches = await reference('the branches', branchesOf());
    if (!schema || !style) {
      throw new RefusedCall(emptySpaceMessage);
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
      ...(instructions ? { instructions } : {}),
      ...(entitlements ? { entitlements } : {}),
      ...(branches ? { branches } : {})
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
  const listSpaces = authoring?.spaces;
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
  const branches = authoring?.branches;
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
  const persistersFor = (write: SSRWriteContext, env: Env): Persisters => ({
    schema: saveSchema
      ? async schema => saveSchema(requireWritableSpaceId(), env, schema, write, (await getSpace(env)).schema)
      : undefined,
    style: saveStyle
      ? async style => saveStyle(requireWritableSpaceId(), env, style, write, (await getSpace(env)).style)
      : undefined,
    saveConnector: saveConnector ? entry => saveConnector(requireCodeSpaceId(), entry, write) : undefined,
    deleteConnector: deleteConnector ? id => deleteConnector(requireCodeSpaceId(), id, write) : undefined,
    saveAction: saveAction ? entry => saveAction(requireCodeSpaceId(), entry, write) : undefined,
    deleteAction: deleteAction ? id => deleteAction(requireCodeSpaceId(), id, write) : undefined,
    saveFunctions: saveFunctions ? (files, base) => saveFunctions(requireCodeSpaceId(), files, base, write) : undefined,
    saveData: saveData ? (files, base) => saveData(requireWritableSpaceId(), files, base, write) : undefined,
    tests: saveSchema
      ? async schema => saveSchema(requireTestableSpaceId(), env, schema, write, (await getSpace(env)).schema)
      : undefined,
    ...(grant?.codeRefusal === undefined ? {} : { codeRefusal: grant.codeRefusal })
  });

  // Under maintenance an agent writes nothing (`maintenanceFreeze`): asked once per request, before its first write.
  let freeze: Promise<string | undefined> | undefined;
  const frozen = (): Promise<string | undefined> =>
    (freeze ??= writeFreeze(spaceId !== undefined && maintenance ? () => maintenance.status(spaceId) : undefined));

  // Load each environment at most once per request, and only on first read/write — never for the handshake.
  const loaded = new Map<string, Promise<Space>>();
  const getSpace = (env: Env): Promise<Space> => {
    const known = loaded.get(placeKey(env));
    if (known) {
      return known;
    }

    const loading = loadSpace(env);
    loaded.set(placeKey(env), loading);

    return loading;
  };

  const ownSkills = withSpaceSkills && spaceId !== undefined ? await readInstructions(spaceId) : undefined;
  const server = new McpServer(
    { name: 'plitzi-mcp', version: mcpVersion() },
    {
      instructions: hasSpace ? serverInstructions : widgetsOnlyInstructions,
      // Built for one request, it has nobody to tell that a list changed: said, or a client waits on a stream for it.
      capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
      extensions: [await skillsFor(hasSpace, ownSkills)]
    }
  );

  const getChanges = authoring?.changes;
  registerResources(
    server,
    () => getSpace(DRAFT),
    DRAFT,
    log,
    hasSpace,
    getChanges ? query => getChanges(requireSpaceId(), DRAFT, query) : undefined
  );

  // Every MCP App's ui:// page. They carry their own script and styles, so they are always registered; the
  // settings are the deployment's, not the connection's, and only change what the page hands the view.
  registerApps(server, { streaming: renderStreaming, proxyEndpoint: proxy?.endpoint });

  // Register every tool straight from the shared registry: identity + input schema + behavior come from each
  // tool's descriptor, so a new tool is picked up here with no per-tool wiring. `signal` ends with the call: a wait
  // the client gave up on is not waited out.
  const toolContext = async (tool: ToolDef, args: unknown, signal: AbortSignal): Promise<ToolContext> => {
    const write = writeOf(args);
    const env = await workingEnvironmentOf(tool, args);

    return {
      space: tool.documents === false ? emptySpace() : await getSpace(env),
      env,
      persisters: persistersFor(write, env),
      spaceId: requireSpaceId(),
      ...(listSpaces && grant ? { spaces: () => listSpaces(grant) } : {}),
      ...(grant?.client ? { client: grant.client } : {}),
      preview,
      screenshot,
      proxy: proxyForTool(proxy, tool.name),
      ...(tryFunction ? { tryFunction: (task, params) => tryFunction(requireCodeSpaceId(), task, params, write) } : {}),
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
                comments.list(requireSpaceId(), env, {
                  ...query,
                  ...(forMe ? { forUserId: grant?.userId ?? -1 } : {})
                }),
              people: () => comments.people(requireSpaceId()),
              awaitingApproval: () => comments.awaitingApproval(requireSpaceId(), env),
              ...(grant?.userId === undefined ? {} : { me: grant.userId }),
              open: asked => comments.open(requireSpaceId(), env, asked, write),
              reply: (threadId, body, internal) =>
                comments.reply(requireSpaceId(), env, threadId, body, write, internal ? { internal } : undefined),
              setStatus: (threadId, status) => comments.setStatus(requireSpaceId(), env, threadId, status, write),
              assign: (threadId, userId) => comments.assign(requireSpaceId(), env, threadId, userId, write)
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
      // Listing and comparing branches are reads; making, updating, merging and removing one are writes, held on the
      // platform to who may design the space — and a merge to a review approving the branch as it is.
      ...(branches
        ? {
            branches: {
              list: () => branches.list(requireSpaceId()),
              compare: (name: string) => branches.compare(requireSpaceId(), name),
              create: (name: string) => branches.create(requireWritableSpaceId(), name, write),
              update: (name: string, choices) => branches.update(requireWritableSpaceId(), name, choices, write),
              merge: (name: string, asked) => branches.merge(requireWritableSpaceId(), name, asked, write),
              remove: (name: string) => branches.remove(requireWritableSpaceId(), name, write)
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
    env: DRAFT,
    persisters: persistersFor(requestWrite, DRAFT),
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

    return tool.executePublic ? args => tool.executePublic?.(args, DRAFT) : undefined;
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
    const run = async (args: unknown, { mcpReq: { signal } }: ServerContext) => {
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
        const { code, message, reference } = failureOf(error);
        log.toolCall(tool.name, args, performance.now() - start, error, reference);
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

        if (error instanceof CodeGrantError) {
          return asText({ error: codeGrantErrorCode, message: error.message });
        }

        // An environment the call cannot work on is the agent's to correct, with what it may write instead.
        if (error instanceof WorkingEnvironmentError) {
          return asText({ error: 'bad-value', message: error.message, validValues: error.validValues });
        }

        // Whatever else was thrown is said as the platform's every answer says it: a refusal in its words, a store
        // away as passing, and a defect by the reference its log line carries — never by the words of the code.
        return { ...asText({ error: code, message, ...(reference ? { reference } : {}) }), isError: true };
      }
    };

    const config = {
      title: tool.title,
      description: tool.description,
      inputSchema: closedInput(
        tool.name,
        operationsCarried && tool.compactInputShape ? tool.compactInputShape : tool.inputShape
      ),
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
