import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import { getToolUiResourceUri, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/app-bridge';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { RENDER_APP_URI } from '../apps';
import { tools as registry } from '../tools';
import { readAppPage, startMcpEndpoint } from './index';

import type { McpEndpoint } from './index';

/** Every step a remote connector (Claude Desktop, ChatGPT developer mode) takes before it can render anything,
 *  asserted through the OFFICIAL host helpers so a spec change fails here instead of killing the App silently. */

const widgetOperations = [
  { type: 'upsertDefinition', ref: 'headline', desktop: { 'font-size': '32px', color: '#3b82f6' } },
  {
    type: 'upsertElement',
    pageRef: 'render',
    element: {
      ref: 'greeting',
      type: 'heading',
      subType: 'h1',
      props: { content: 'Hello from plitzi_render' },
      style: { base: ['headline'] }
    }
  }
];

// The advertised tool schemas sit in the model's context on EVERY request of every conversation this server is
// connected to, so they are the most expensive thing the MCP owns — far more than any payload a tool ever carries.
// Four tools take the op union; inlining it in each measured ~102k tokens until the shared subschemas were given
// registry ids (see operations/schemaIds.ts). This budget is what stops that from creeping back silently.
//
// Raised from 170k when the server-action ops landed: three ops with their own document vocabulary cost ~5k, and
// that is what a new WRITE DOMAIN is worth. It is deliberately not headroom — the same ops cost 13k before their
// subschemas were registered, and the failing test is what caught that. Raise it only for a domain, never to make
// a duplicated shape fit.
//
// Raised again from 176k for the font manifest: `upsertFont` and `deleteFont` are a domain of their own — a key on
// the style document, a resource family, and a vocabulary nothing else speaks — and they cost 6.3k. That figure is
// already the trimmed one: `display`, `preload`, `subsets` and per-face unicode ranges were left out of the agent's
// schema because they are panel tuning, not decisions an agent makes, and each field is carried four times over.
// Nothing here is shared enough to earn a registry id (see schemaIds.ts: an id on a schema used once costs more
// than the copy it replaces).
//
// Raised from 182k for ancestor conditions (`ancestors` on a style slot): a style capability of its own, and ~4.1k
// with its two shapes already registered (without the ids it cost 27k — every style op carries it, per slot).
//
// Raised from 187k for `whileRunning` on a flow's trigger — what a trigger fired again while its flow runs does
// (skip, parallel, queue): a runtime behaviour of flows, not a panel setting, and ~0.7k with the node shape it sits
// on carried where it already was and its description cut to one line.
//
// Raised from 188k for realtime `channels` on `patchSettings`: a capability of its own (pages that see each other),
// ~2.2k across the four tools that carry the op union — with the size and rate limits left out of the agent's schema
// and the meaning checked by `channelProblems` rather than spelled out as unions.
//
// Raised from 190k for space functions, a write domain of its own — the space's server code: two file ops
// across the four tools that carry the op union, and plitzi_try_function. ~1.5k, with every description cut to one
// line and what an agent needs to write them in the guide, which is read once rather than carried on every request.
//
// Raised from 192k for components, a write domain of their own — reusable subtrees: two ops (upsertComponent,
// deleteComponent) across the four tools that carry the op union, ~4.2k. Every element op already works inside a
// component through `pageRef`, so nothing else grew; a prop's shape is checked when the op runs and explained in the
// guide, and detaching an instance is the builder's alone.
//
// Raised from 195k for feature flags, a write domain of their own: two ops (upsertFlag, deleteFlag) and the `flag`
// gate on an element, a patch and a page, ~4k across the four tools that carry the op union — the gate registered
// once (`ElementFlag`), a rule written in the `RuleGroup` already there, and what a rule may match in the guide.
//
// Raised from 199k for an element's `anchor` — its DOM id, which `/page#section` and a link's `hash` land on: a field
// of the element and of its patch, ~1k across the four tools that carry the op union, registered once
// (`ElementAnchor`) with its description cut to one line.
//
// Raised from 200.5k for the notifications' look on `patchSettings`: one field, a record whose keys its one-line
// description names (a property per key measured ~3k more across the four tools), ~0.8k in all.
//
// Raised from 201.5k for an element's declared `motion` — the presets the SDK's stylesheet plays: a field of the
// element and of its patch, ~1.1k across the four tools that carry the op union, registered once (`ElementMotion`) as
// an open object checked by `motionProblems` — spelled out field by field it measured ~3k — with the presets in the
// guide.
//
// Raised from 202.8k for an element's `quiet` — the suggestions it is not offered, persisted so the builder and the MCP
// leave out what authoring does: a field of the element and of its patch, ~0.8k across the four tools, registered once
// (`ElementQuiet`) with a one-line description.
//
// Raised from 203.7k for the space's data — `upsertDataFile` and `deleteDataFile`, the ops an agent writes the JSON its
// server providers read with: ~1.1k across the tools that carry the op union, their words the fewest that say a path is
// read as `/data/<path>`; the rest is in the guide's Data section. Set with ~0.7k of room, so a description clarified
// in passing does not have to raise it again.
//
// Raised from 205.5k for the style language in every style op — a class's `pseudos` and `conditions`, and variants
// that carry their own states and pseudo-elements (what a patch used to drop) — ~12k across the four tools that carry
// the op union, factored into six shared definitions (`StylePseudos`, `StyleConditions`, `StyleVariantRules` and their
// patches; inlined it measured ~130k more), and for the toasts' parts as `notifications` fields; the words are in the
// guide. Set with ~0.6k of room.
//
// Lowered from 218.5k to 71.6k, for small models (`docs/en/agent-tooling.md`): the op union is listed once, by plitzi_apply. plitzi_validate became its
// `dryRun`; a saved page is seen with plitzi_look, and a batch through `look` on that same `dryRun`; plitzi_render names its operations' types only (`compactInputShape`) while plitzi_apply is listed
// beside it. Measured at 70.9k with ~0.7k of room — the whole listing an agent loads before it does anything.
//
// Raised to 73k: every operation now refuses a field it does not have (`additionalProperties: false`, ~1.4k across the
// 48), where one used to be dropped and the batch answered success — `prop` for `props` applied nothing. Measured at
// 72.3k with ~0.7k of room.
//
// Raised to 76k for the intent tools (plitzi_set_attributes, plitzi_set_classes, plitzi_bind_attribute,
// plitzi_place_component, plitzi_add_page): a small model changes attributes, classes and bindings, places a component
// and adds a page with a few parameters instead of composing operations. plitzi_preview and plitzi_screenshot became
// one plitzi_look. Measured at 75.2k with ~0.8k of room.
//
// Raised to 77k: the room had gone (~76.0k) when upsertPage took `documentScroll` — a page that holds the document
// still, or keeps it from bouncing, for a dashboard used with a finger. Measured at 76.2k with ~0.8k of room.
//
// Raised to 78k for plitzi_activity: an agent follows the space — a person's edit, a version out, an action failing —
// instead of reading it again and again. Its descriptions were cut to the bone first. Measured at 77.2k with ~0.8k of
// room.
//
// Raised to 79k when patchSettings took `withheldPage`: the page a space draws where a page is withheld from its
// visitor, its own 401/403 instead of the platform's words. Measured at 78.1k with ~0.9k of room.
//
// Raised to 80k when plitzi_test run took `tags`: a long list of journeys run a part at a time, as the builder and the
// CLI filter it. Measured at 79.1k with ~0.9k of room.
//
// Raised to 81.5k for addSpec: an element tree written as the authoring skill writes one, so an agent writes one
// vocabulary in a project and over the MCP. Its descriptions were cut first. Measured at 80.8k with
// ~0.7k of room.
//
// Raised to 82.3k for the four fields that said nothing to the agent — search's `filters`, try-function's `params` and
// `dryRun`, activity's `limit` — found when the docs' MCP reference was generated from the tools.
// Measured at 81.8k.
//
// Raised to 84.2k for plitzi_releases, plitzi_publish and plitzi_rollback: what each domain serves, a
// publish and a rollback, which an agent could not do over the MCP before. Measured at 83.7k.
//
// Raised to 85.1k for a space's visitor roles and its tenants (`patchSettings`' `visitorRoles` and `tenants`): what a
// space serving many tenants declares, which an agent could not write over the MCP before.
// Measured at 84.6k.
//
// Raised to 85.6k for a folder's and a layout's site (`upsertFolder`'s and `upsertLayout`'s `tenant`): a space
// serving tenants keeps its own pages and theirs apart, which an agent could not file over the MCP before. Their
// descriptions were cut first. Measured at 85.2k.
//
// Raised to 85.7k for what a page is (`upsertPage`'s `pageType`: the 404 page, the maintenance page), which replaced
// a slug of `*` and a flag of its own; its description was cut first. Measured at 85.6k.
//
// Raised to 86.3k for plitzi_maintenance: an environment of the space put under maintenance and opened again, its
// status read — what an agent could not do over the MCP before. Its descriptions were cut first. Measured at 86.25k.
//
// Raised to 86.9k for the unavailable page (`upsertPage`'s `pageType: "unavailable"` and `unavailableWhen`): the page
// drawn in a page's place when the space cannot be served, in the cases its author chose. Measured at 86.82k.
//
// Raised to 88.8k for `compact` in every style op and part: tablet and mobile at once, which the shared linter told
// agents to write (`tablet-rule-skips-mobile`) and the MCP did not take. Said once per op, not per part; the key alone
// is 0.8k of it. Measured at 88.70k.
//
// Raised to 89.2k for `plitzi_activity`'s filters (`kinds`, `origin`, `entityId`, `userId`): the activity narrowed the
// way the builder's Activity panel reads it. Their descriptions were cut first. Measured at 89.15k.
//
// Raised to 89.3k for `plitzi_apply`'s `reason`: what the person asked for, kept with the change and shown to their
// team in the builder's Activity. Its description was cut first. Measured at 89.27k.
//
// Raised to 89.9k for `reason` on every other tool that saves a document (`plitzi_test` and the five intents): a
// change made through them says why as one through `plitzi_apply` does. One field, its description cut to a line.
// Measured at 89.88k.
//
// Raised to 91.9k for the space's comments: `plitzi_comments` (the feedback people left, pinned to elements) and
// `plitzi_comment` (reply, claim, addressed, resolve, open), and `threadId` on every tool that saves — what an agent
// could not read nor answer before. Their descriptions were cut to a line; the guide says the rest. Measured at 91.82k.
//
// Raised to 92k for mentions and assignment: `forMe` on `plitzi_comments` ("attend what is mine"), and `assign`,
// `unassign` and `assignee` on `plitzi_comment`. Measured at 91.99k.
//
// Raised to 93.4k for reviews and deliveries: `plitzi_reviews` (where each review stands, asking one — never a verdict)
// and `plitzi_deliveries` (a snapshot's delivery notes, written for the person). Their descriptions cut to two lines
// each, their fields to a few words; the guide says the rest. Measured at 93.39k; 93.48k once every field said what it
// is, as the public reference asks of each.
//
// Raised to 94.2k for `plitzi_decisions`: the decisions kept with the space, read and written for the person (never
// removed). Its description two lines, its fields a few words each; the guide says the rest. Measured at 94.11k.
//
// Raised to 94.3k for `internal` on `plitzi_comment`'s reply: an internal note of the team on a thread shared with a
// client, as a person writes one in the builder. Its field a few words; the guide says the rest. Measured at 94.24k.
//
// Raised to 94.5k for `reason` on `plitzi_publish` and `plitzi_rollback`: why a release goes out, kept with it and shown
// in the builder's Activity, as every write that saves a document says it. The shared field; measured at 94.45k.
//
// Raised to 95.9k for `plitzi_sketches` and `plitzi_sketch`: a space's sketches read as lines and written
// by operations. Their descriptions a line each, their fields a few words, the operations listed by name alone — every
// operation's fields are the guide's (§ Sketches), checked whole as a write runs. Measured at 95.87k.
//
// Raised to 96.1k for `sketchId` and `pageId` on `plitzi_comment`: a thread opened on a sketch page's object, as the
// builder pins one. Its fields a few words each; the guide says the rest. Measured at 96.04k.
//
// Raised to 96.2k for the sketch operation `converted` (a page marked made a page of the space) and a description of
// `plitzi_sketch`'s `action`, which the public reference holds every field to. Measured at 96.10k.
//
// Raised to 96.7k for `convert` on `plitzi_sketches`: a page the person chose given as an `addSpec`, its parts, layers
// and the layouts the agent sees fit — the fields bare, the guide (§ Sketches) says the rest. Measured at 96.61k.
//
// Raised to 96.9k for a line on \`plitzi_sketches\`, \`plitzi_sketch\` and \`plitzi_add_page\` each saying a sketch's
// pages are not the space's, and which tool makes which — so an agent asked for a page of the site never reaches for a
// sketch, nor one asked for a mockup for the space. Measured at 96.80k.
//
// Raised to 98.3k for `environment` and, apart from it, `branch` on every tool that reads or writes the documents
// (search, read, look, the intents beside apply): a branch the guide promised was ignored and its writes landed on
// the draft; each call now names where it works, a few words each. Measured at 98.16k.
//
// Raised to 98.7k for `environment` and `branch` on plitzi_comments and plitzi_comment: a branch carries its own
// threads, and an agent read and answered the draft's whatever the branch it worked on. Measured at 98.60k.
//
// Raised to 98.9k for `environment` and `branch` on plitzi_activity: an agent on a branch heard only the draft's
// edits, never a person's on the branch it worked on. Measured at 98.81k.
//
// Raised to 99.8k for `plitzi_branches`: the space's branches listed, compared, made, updated, merged and removed —
// an agent could only work on one a person had made. Its description two lines, its fields a few words; the guide
// says the rest. Measured at 99.69k.
//
// Raised to 100.9k for `upsertKeyframes` and `deleteKeyframes`: keyframes were raw CSS in customCss, unchecked — a
// typo in a frame animated nothing and a renamed one stopped every class that played it, with nothing said. Their
// descriptions a line each; the guide says the rest. Measured at 100.81k.
//
// Raised to 101.2k for `plitzi_spaces`: asked to work on another space, an agent did not know which space it was on,
// that a connection is one, nor what to tell the person to do. No input; its description two lines, its answer the
// steps. Measured at 101.10k.
//
// Raised to 101.6k for `despiteTests` on plitzi_publish and plitzi_branches: held back by the space's tests, an agent
// had no way to go on when the person says so. A line on each, the guide says the rest. Measured at 101.52k.
const TOOLS_BUDGET_BYTES = 101_600;

// Close to the real size (~1.67 MB) on purpose: the page travels inline on every read, so growth must be
// deliberate. What is left is mostly the SDK runtime and its stylesheet.
const PAGE_BUDGET_BYTES = 2_000_000;

/**
 * Whether the SDK the widget bundles is a development build — which no deployment serves.
 *
 * The budget is for the page as it SHIPS, and a deployment serves the SDK's production build. A development build fixes
 * `process.env.NODE_ENV` to `development` when it is built, so its dev-only branches survive the widget's own
 * minification and the page comes out a few percent heavier than anything anybody is sent. The two builds are told
 * apart by what distinguishes them in the SDK's config: the production one is minified, the development one is not.
 */
const sdkIsDevelopmentBuild = (): boolean => {
  const sdk = readFileSync(createRequire(import.meta.url).resolve('@plitzi/plitzi-sdk'), 'utf-8');

  return sdk.split('\n').length > 10_000;
};

describe('MCP connector (Streamable HTTP, no auth)', () => {
  let endpoint: McpEndpoint;

  beforeAll(async () => {
    endpoint = await startMcpEndpoint();
  }, 30_000);

  afterAll(async () => {
    await endpoint.close();
  });

  it('handshakes without credentials, so the public surface is reachable', () => {
    expect(endpoint.client.getServerVersion()?.name).toBe('plitzi-mcp');
    expect(endpoint.client.getInstructions()).toBeTruthy();
  });

  it('advertises plitzi_render with a ui:// resource a host can resolve', async () => {
    const { tools } = await endpoint.client.listTools();
    const render = tools.find(tool => tool.name === 'plitzi_render');

    expect(render).toBeDefined();
    expect(getToolUiResourceUri(render ?? {})).toBe(RENDER_APP_URI);
    // Both spellings ship, so a host that only knows the older flat key still finds the App.
    expect(render?._meta?.ui).toEqual({ resourceUri: RENDER_APP_URI });
    expect(render?._meta?.['ui/resourceUri']).toBe(RENDER_APP_URI);
  });

  it('lists the App under the MCP Apps mime type', async () => {
    const { resources } = await endpoint.client.listResources();
    const app = resources.find(resource => resource.uri === RENDER_APP_URI);

    expect(app?.mimeType).toBe(RESOURCE_MIME_TYPE);
  });

  it('serves a page the strictest sandbox can run', async () => {
    const { html, mimeType, meta } = await readAppPage(endpoint, RENDER_APP_URI);

    expect(mimeType).toBe(RESOURCE_MIME_TYPE);
    // Pinned as SERVED (apps.test.ts pins it as registered): tightening it must be a visible change.
    expect(meta?.ui).toEqual({
      csp: {
        resourceDomains: ['*', 'https:', 'https://*', 'data:', 'blob:'],
        connectDomains: ['*', 'https:', 'https://*']
      }
    });
    expect(html).not.toMatch(/<(?:script|link)[^>]+(?:src|href)=/u);
    expect(html).not.toContain('importmap');
  });

  // Skipped, and listed as skipped, against a development build of the SDK: see `sdkIsDevelopmentBuild`.
  it.skipIf(sdkIsDevelopmentBuild())('serves that page within its size budget, as it ships', async () => {
    const { html } = await readAppPage(endpoint, RENDER_APP_URI);

    expect(Buffer.byteLength(html)).toBeLessThan(PAGE_BUDGET_BYTES);
  });

  it('returns a compact summary to the model and the widget payload to the App', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: { operations: widgetOperations }
    });

    const summary = JSON.stringify(result.content);
    expect(summary).toContain('"rendered\\":true');
    // The model must never pay for the payload: the widget rides out-of-band.
    expect(summary).not.toContain('offlineData');
    expect(result.structuredContent).toMatchObject({ rendered: true, rootRef: 'render', elementCount: 1 });
  });

  // The op union travels to the host as JSON Schema, and a recursive op can make that conversion blow the stack —
  // the server then answers tools/list with an internal error and the connector is dead. Only a real listing over
  // the wire catches it: the unit tests never serialise the schema.
  it('serialises every tool schema, including the recursive template ops', async () => {
    const { tools } = await endpoint.client.listTools();

    expect(tools.length).toBeGreaterThan(0);
    for (const tool of tools) {
      expect(tool.inputSchema, `${tool.name} has no input schema`).toBeTruthy();
      expect(() => JSON.stringify(tool.inputSchema)).not.toThrow();
    }

    const schema = JSON.stringify(tools.find(tool => tool.name === 'plitzi_render')?.inputSchema);
    expect(schema).toContain('repeatElement');
    expect(schema).toContain('upsertDefinitions');
  });

  // Served by the reader yet never registered, a listing answered "not found" to every client: each the guide sends an
  // agent to is registered, or no client can open it.
  it('registers every listing of a space the guide names, so a client can open it', async () => {
    const attached = await startMcpEndpoint({ spaceId: 1 });
    try {
      const uris = (await attached.client.listResources()).resources.map(resource => resource.uri);

      for (const uri of ['pages', 'layouts', 'components'].map(name => `plitzi://schema/main/${name}`)) {
        expect(uris).toContain(uri);
      }

      expect(uris).toContain('plitzi://issues/main');
    } finally {
      await attached.close();
    }
  });

  // What lets a host run a read without asking first, and ask before a write: each tool's own `access`, said once.
  it('marks each tool read-only exactly when it never writes', async () => {
    const attached = await startMcpEndpoint({ spaceId: 1 });
    try {
      const { tools } = await attached.client.listTools();
      const access = new Map(registry.map(tool => [tool.name, tool.access]));

      expect(tools.length).toBeGreaterThan(0);
      for (const tool of tools) {
        expect(tool.annotations?.readOnlyHint, tool.name).toBe(access.get(tool.name) === 'read');
      }

      expect(tools.find(tool => tool.name === 'plitzi_read')?.annotations?.readOnlyHint).toBe(true);
      expect(tools.find(tool => tool.name === 'plitzi_apply')?.annotations?.readOnlyHint).toBe(false);
    } finally {
      await attached.close();
    }
  });

  // Measured on a connection WITH a space: that is the full listing, and the one the budget is about — the guest
  // surface advertises a fraction of it.
  it('keeps the whole tool listing inside its token budget, with the shared schemas factored out', async () => {
    const attached = await startMcpEndpoint({ spaceId: 1 });
    try {
      const { tools } = await attached.client.listTools();
      const listing = tools.reduce(
        (total, tool) => total + JSON.stringify(tool.inputSchema).length + (tool.description?.length ?? 0),
        0
      );

      expect(listing).toBeLessThan(TOOLS_BUDGET_BYTES);
      // The op union must arrive as refs into `$defs`, not as N inlined copies of the same element/CSS shapes.
      const apply = tools.find(tool => tool.name === 'plitzi_apply')?.inputSchema as {
        $defs?: Record<string, unknown>;
      };
      expect(Object.keys(apply.$defs ?? {})).toEqual(expect.arrayContaining(['Element', 'Css', 'RuleGroup']));
      // …and only there: beside it, plitzi_render names its operations' types and leaves their fields to apply's.
      const render = JSON.stringify(tools.find(tool => tool.name === 'plitzi_render')?.inputSchema);
      expect(render).toContain('repeatElement');
      expect(render).not.toContain('"$defs"');
    } finally {
      await attached.close();
    }
  });

  it('renders a nested repeat over the wire — the shape a real list widget uses', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: {
        operations: [
          { type: 'upsertDefinitions', definitions: { list: { desktop: { display: 'flex' } } } },
          {
            type: 'repeatElement',
            pageRef: 'render',
            ref: 'timeline',
            style: { base: ['list'] },
            template: {
              ref: 'day',
              type: 'container',
              children: [
                { ref: 'title', type: 'heading', subType: 'h3', props: { content: '{{item.park}}' } },
                {
                  ref: 'body',
                  type: 'container',
                  repeat: {
                    items: '{{item.blocks}}',
                    template: { ref: 'blk', type: 'text', props: { content: '{{item.text}}' } }
                  }
                }
              ]
            },
            items: [
              { park: 'Magic Kingdom', blocks: [{ text: 'Rope drop' }, { text: 'Space Mountain' }] },
              { park: 'EPCOT', blocks: [{ text: 'Cosmic Rewind' }] }
            ]
          }
        ]
      }
    });

    // 1 wrapper + 2 days × (title + body) + 3 blocks.
    expect(result.structuredContent).toMatchObject({ rendered: true, elementCount: 10 });
  });

  // Iterating on a widget must not cost the whole widget again. The server cannot merge the delta itself (it keeps
  // nothing between calls), so it answers with a courier result the open view merges and re-sends — these two tests
  // pin the halves of that contract the model and the view depend on.
  it('hands a patch back as a courier result instead of trying to render it', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: {
        patch: true,
        renderId: 'r7f3a2c',
        operations: [{ type: 'patchDefinition', ref: 'headline', desktop: { color: 'red' } }]
      }
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ patch: true, renderId: 'r7f3a2c' });
    // The delta rides out-of-band for the view; the model only gets told what happened.
    expect((result.structuredContent as { operations: unknown[] }).operations).toHaveLength(1);
    expect(JSON.stringify(result.content)).not.toContain('offlineData');
    expect(JSON.stringify(result.content)).toContain('patch');
  });

  it('defers validation on a patch instead of judging the delta against an empty widget', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: {
        patch: true,
        renderId: 'r7f3a2c',
        // `card-3` exists only in the widget the view is holding; validating here would reject a valid patch.
        operations: [{ type: 'patchElement', pageRef: 'render', ref: 'card-3', props: { content: 'x' } }]
      }
    });

    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ patch: true });
    expect(JSON.stringify(result.content)).not.toContain('not found');
  });

  it('refuses a patch with no renderId: nothing names the widget it would be merged into', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: {
        patch: true,
        operations: [{ type: 'patchDefinition', ref: 'headline', desktop: { color: 'red' } }]
      }
    });

    expect(JSON.stringify(result.content)).toContain('renderId');
    expect(result.structuredContent).toBeUndefined();
  });

  it('refuses an empty patch, which would merge nothing and re-render the same widget', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: { patch: true, operations: [] }
    });

    const text = JSON.stringify(result.content);
    expect(text).toContain('no operations');
    // Nothing to hand the view: no courier payload, so it never re-renders.
    expect(result.structuredContent).toBeUndefined();
  });

  it('returns the batch it rendered so the view can merge a later patch into it', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: { operations: widgetOperations }
    });

    // Out-of-band only: the view needs it, the model must never pay for it.
    expect((result.structuredContent as { operations: unknown[] }).operations).toHaveLength(widgetOperations.length);
    expect(JSON.stringify(result.content)).not.toContain('upsertDefinition');
  });

  it('reports a row missing a template field as a teachable error, naming the row', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: {
        operations: [
          {
            type: 'repeatElement',
            pageRef: 'render',
            ref: 'list',
            template: { ref: 'row', type: 'text', props: { content: '{{item.text}}' } },
            items: [{ text: 'ok' }, { nope: 'x' }]
          }
        ]
      }
    });

    expect(result.isError).toBeFalsy();
    const text = JSON.stringify(result.content);
    expect(text).toContain('items[1]');
    expect(text).toContain('Row 2');
  });

  it('reports a failed render as teachable errors instead of an error response', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_render',
      arguments: {
        operations: [{ type: 'upsertDefinition', ref: 'bad', desktop: { 'not-a-real-css-prop': 'value' } }]
      }
    });

    expect(result.isError).toBeFalsy();
    expect(JSON.stringify(result.content)).toContain("is not in Plitzi's style vocabulary");
  });
});

/** A connection carrying no space — a guest connection or a widgets-only grant. What it must never do is let the
 *  agent spend its turn discovering that: an editing tool it can call but that always refuses reads to the host
 *  (and its user) as a broken server, which is how "cannot connect to Plitzi MCP" ends up on screen. */
describe('guest connection (a grant that carries no space)', () => {
  let endpoint: McpEndpoint;

  beforeAll(async () => {
    endpoint = await startMcpEndpoint();
  }, 30_000);

  afterAll(async () => {
    await endpoint.close();
  });

  it('says what this connection is in the handshake, before anything is called', () => {
    const instructions = endpoint.client.getInstructions() ?? '';

    expect(instructions).toContain('NO Plitzi space');
    expect(instructions).toContain('plitzi_render');
  });

  it('offers only the tools that work without a space, so none of them is a dead end', async () => {
    const { tools } = await endpoint.client.listTools();

    expect(tools.map(tool => tool.name).sort()).toEqual([
      'plitzi_describe_operation',
      'plitzi_read',
      'plitzi_render',
      'plitzi_spaces'
    ]);
  });

  it('lists only the resources it can actually open', async () => {
    const { resources } = await endpoint.client.listResources();
    const uris = resources.map(resource => resource.uri);

    expect(uris).toContain('plitzi://render/guide');
    expect(uris).not.toContain('plitzi://schema/main/pages');
  });

  it('reads the render docs through plitzi_read, the tool an agent reaches for', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_read',
      arguments: { uris: ['plitzi://render/guide', 'plitzi://render/types'] }
    });

    expect(result.isError).toBeFalsy();
    const [guide, types] = (JSON.parse((result.content as { text: string }[])[0].text) as { results: unknown[] })
      .results as { data?: unknown; error?: string }[];
    expect(typeof guide.data).toBe('string');
    expect(types.error).toBeUndefined();
  });

  it('answers a space URI as a state of the connection, not as a failed call', async () => {
    const result = await endpoint.client.callTool({
      name: 'plitzi_read',
      arguments: { uris: ['plitzi://schema/main/pages'] }
    });

    // isError is what a host renders as "cannot connect to this server", so the distinction is the whole point.
    expect(result.isError).toBeFalsy();
    const text = JSON.stringify(result.content);
    expect(text).toContain('NO_SPACE_ATTACHED');
    expect(text).toContain('plitzi_render');
  });
});

/** Requests fired outside the JSON-RPC session. Each one is a real hang or failed connection seen against a
 *  desktop host. */
describe('connector probes (what a desktop host sends before/around the session)', () => {
  let endpoint: McpEndpoint;

  beforeAll(async () => {
    endpoint = await startMcpEndpoint();
  }, 30_000);

  afterAll(async () => {
    await endpoint.close();
  });

  it('answers the CORS preflight, so a browser-based host may connect', async () => {
    const response = await endpoint.request({ method: 'OPTIONS' });

    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });

  it('refuses the GET event stream instead of leaving the host hanging on it', async () => {
    const response = await endpoint.request({ method: 'GET' });

    expect(response.status).toBe(405);
    expect(response.headers.get('allow')).toContain('POST');
  });

  it('answers OAuth discovery with a clean 404, so auth negotiation does not stall', async () => {
    const response = await endpoint.request({ path: '/.well-known/oauth-protected-resource' });

    expect(response.status).toBe(404);
  });
});
