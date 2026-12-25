import { ResourceTemplate } from '@modelcontextprotocol/server';

import { failureOf } from '@plitzi/sdk-kernel/http';

import { resourceErrorMessage } from './canonical';
import { envelope, jsonContents } from './envelope';
import { EXPLAIN_URI_TEMPLATE, explainResource } from './explain';
import { registerRenderResources } from './renderGuide';
import { readResource } from './router';
import { cssProperties, cssShorthands } from '../catalogs';
import { guideContents, guideTopics, isGuideTopic } from '../helpers/guide';
import { RefusedCall } from '../helpers/refusal';
import {
  changesUri,
  guideTopicUri,
  guideUri,
  instructionFileUri,
  instructionsUri,
  placeSegment,
  typeUri
} from '../helpers/uris';

import type { McpLog } from '../helpers';
import type { Space } from '../helpers';
import type { Env } from '../types';
import type { McpServer } from '@modelcontextprotocol/server';
import type { SSRChangePage, SSRChangeQuery } from '@plitzi/sdk-kernel/types';

/** A page an agent can read in one go: each change carries whole elements before and after. */
const CHANGES_PAGE = 20;

/** Register every resource on the MCP server: fixed listings plus templated per-item reads. The space is
 *  loaded lazily via getSpace, so listing resources never touches the store — only reading one does.
 *
 *  `hasSpace` is false when the connection reaches no space (a guest / widgets-only grant): the space-dependent
 *  families are then not registered at all, so the catalog the agent browses holds only what it can actually
 *  open — no listing that answers every read with the same refusal. */
export const registerResources = (
  server: McpServer,
  getSpace: () => Promise<Space>,
  env: Env,
  log: McpLog,
  hasSpace: boolean,
  readChanges?: (query: SSRChangeQuery) => Promise<SSRChangePage>
): void => {
  /** What the client is told of a read that failed, in words an answer may carry (`failureOf`); the log has the rest. */
  const readFailed = (uri: string, start: number, error: unknown): Error => {
    const { message, reference } = failureOf(error);
    log.resourceRead(uri, performance.now() - start, error, reference);

    return new Error(message, { cause: error });
  };

  const emit = async (uri: string) => {
    const start = performance.now();
    try {
      const result = readResource(await getSpace(), env, uri);
      if (!result) {
        throw new RefusedCall(resourceErrorMessage(env, uri));
      }

      log.resourceRead(uri, performance.now() - start);

      return jsonContents(uri, result);
    } catch (error) {
      throw readFailed(uri, start, error);
    }
  };

  // Public, space-independent resources: served straight from static data so they resolve no spaceId and load
  // no space — reachable even on an unauthenticated connection. They cannot go through `emit` (it loads the
  // space), so they log their own read: the log names the URI a client asked for, whether or not it needed a space.
  const emitStatic = <T>(uri: string, read: () => T): T => {
    const start = performance.now();
    const result = read();
    log.resourceRead(uri, performance.now() - start);

    return result;
  };

  const markdownContents = (uri: string, text: string) => ({ contents: [{ uri, mimeType: 'text/markdown', text }] });

  server.registerResource(
    'Guide',
    guideUri,
    {
      description: 'How to read and write this space through this server: the start, and its topics — each read alone',
      mimeType: 'text/markdown'
    },
    () => emitStatic(guideUri, () => markdownContents(guideUri, guideContents))
  );

  server.registerResource(
    'Guide topic',
    new ResourceTemplate(guideTopicUri('{topic}'), { list: undefined }),
    { description: `One topic of the guide: ${Object.keys(guideTopics).join(', ')}`, mimeType: 'text/markdown' },
    (uri: URL) => {
      const topic = uri.href.slice(guideTopicUri('').length);

      return emitStatic(uri.href, () =>
        markdownContents(
          uri.href,
          isGuideTopic(topic)
            ? guideTopics[topic]
            : `No topic "${topic}" in the guide: ${Object.keys(guideTopics).join(', ')}.`
        )
      );
    }
  );

  server.registerResource(
    'CSS properties',
    'plitzi://css-properties',
    {
      description: 'Valid kebab-case CSS property keys, plus the shorthands that are accepted and auto-expanded',
      mimeType: 'application/json'
    },
    () =>
      emitStatic('plitzi://css-properties', () =>
        jsonContents('plitzi://css-properties', envelope({ properties: cssProperties, shorthands: cssShorthands }))
      )
  );

  // What a name means when authoring — an element, a step, a trigger, a problem's code, a transformer — from the
  // catalogues the checks read; a kind's plural (`steps`) lists every one of it. The CLI's `plitzi explain`, as a read.
  server.registerResource(
    'Explain',
    new ResourceTemplate(EXPLAIN_URI_TEMPLATE, { list: undefined }),
    {
      description:
        'What a name means when authoring: an element (container), a step (navigate), a trigger (onScroll), a problem code ' +
        '(class-and-css) or a transformer — or every one of a kind: elements, steps, triggers, codes, transformers',
      mimeType: 'application/json'
    },
    (uri: URL) => emitStatic(uri.href, () => jsonContents(uri.href, envelope(explainResource(uri.href))))
  );

  // How to author a plitzi_render widget (guide + usable element-type catalog) — public, so a conversational agent
  // holding only that tool can read them.
  registerRenderResources(server, log);

  if (!hasSpace) {
    return;
  }

  // Space-dependent listings: reading any of these resolves the spaceId and loads the space via getSpace.
  const fixed: Array<[string, string, string]> = [
    [
      'Primer',
      `plitzi://primer/${placeSegment(env)}`,
      'Read this FIRST. Cold-start bundle in one call: the guide’s quickstart, SUMMARIES of pages, definitions and ' +
        'variables, and the NAMES of the element types, steps and transformers there are — never full trees or ' +
        'catalogs, so it stays small even on a large space. Each part says where the rest of it is read.'
    ],
    ['Element types', 'plitzi://types', 'Observed element types with props, slots and subTypes'],
    [
      'Pages',
      `plitzi://schema/${placeSegment(env)}/pages`,
      'Page summaries (ref, label, elementCount) — no element trees'
    ],
    [
      'Layouts',
      `plitzi://schema/${placeSegment(env)}/layouts`,
      'Shared layout shells (header/sidebar/footer) and the pages rendered inside each — `/{ref}` for one'
    ],
    [
      'Components',
      `plitzi://schema/${placeSegment(env)}/components`,
      'The space’s components — a subtree written once, placed as instances: ref, label, props, slots, rootRef and ' +
        'instances — `/{ref}` for one'
    ],
    ['Folders', `plitzi://folders/${placeSegment(env)}`, 'Page folders (the sidebar tree): ref, name, slug, parentId'],
    ['Style definitions', `plitzi://definitions/${placeSegment(env)}`, 'Style definition refs (names)'],
    [
      'Global styles',
      `plitzi://global-styles/${placeSegment(env)}`,
      'Element types that have a site-wide global style'
    ],
    [
      'Id styles',
      `plitzi://id-styles/${placeSegment(env)}`,
      'DOM ids that have an id rule (#id) targeting a single element'
    ],
    ['Style variables', `plitzi://style-variables/${placeSegment(env)}`, 'Design tokens by category'],
    [
      'Fonts',
      `plitzi://fonts/${placeSegment(env)}`,
      'The font families the space loads, with their source and fallback'
    ],
    [
      'Keyframes',
      `plitzi://keyframes/${placeSegment(env)}`,
      'The @keyframes the space declares, each frame by its offset, and those still written by hand in customCss'
    ],
    [
      'Schema variables',
      `plitzi://schema-variables/${placeSegment(env)}`,
      'Space-level values referenced via {{name}}'
    ],
    [
      'Feature flags',
      `plitzi://flags/${placeSegment(env)}`,
      'The feature flags the space declares, each a default and its rules: read as {{ flags.<name> }}, named by the ' +
        '`flag` of an element or a page'
    ],
    [
      'Settings',
      `plitzi://settings/${placeSegment(env)}`,
      'Space-level settings: global customCss, state/auth configuration and the redirects from old addresses'
    ],
    [
      'Interactions catalog',
      `plitzi://interactions/${placeSegment(env)}`,
      'Interaction actions (observed, grouped by node type) plus the built-in vocabularies — globalCallbacks (with ' +
        'their source module), element callbacks and utilities — each with its full param schema, the vocabulary ' +
        'for upsertInteractionFlow'
    ],
    [
      'Data sources catalog',
      `plitzi://data-sources/${placeSegment(env)}`,
      'Data-source paths and binding targets observed in this space — the vocabulary for upsertBinding'
    ],
    [
      'Connector presets',
      'plitzi://connector-presets',
      'Working starting manifests for Strapi, WordPress, Directus, Contentful and a plain REST API, plus every ' +
        'template token the connector engine binds — read this before writing a connector by hand'
    ],
    [
      'Connectors',
      `plitzi://connectors/${placeSegment(env)}`,
      'Server-side CMS/API connectors configured for this space: each with the read/write endpoints it can ' +
        'address, the filter operators it accepts and the fields it publishes — what a server-rendered ' +
        'apiContainer points at'
    ],
    [
      'Server tasks',
      `plitzi://actions/${placeSegment(env)}/tasks`,
      'The steps a server action can be built from on THIS deployment: each with its parameters — read before ' +
        'authoring a flow, since a task this server does not have cannot run'
    ],
    [
      'Server actions',
      `plitzi://actions/${placeSegment(env)}`,
      'Server actions this space runs: what starts each one, who may run it, and the input/output contract a ' +
        'caller is held to — what a runServerAction step points at'
    ],
    [
      'Functions',
      `plitzi://functions/${placeSegment(env)}`,
      'The space’s own server code: which files it is, and the tasks, routes and hosts it declares — its tasks are ' +
        'steps like any server task'
    ],
    [
      'Space map',
      `plitzi://map/${placeSegment(env)}`,
      'The space as a map: its pages, the server actions each runs (from a flow or for its data, and through which ' +
        'layout or component), how every action starts (pages, a clock, a webhook, a tenant’s hook — or nothing), ' +
        'the ways between pages, what each action reaches (kept data, settings, email, outside hosts, the space’s ' +
        'code) and whether it writes, and every reference to an action or page that does not exist'
    ],
    [
      'Space check',
      `plitzi://issues/${placeSegment(env)}`,
      'What the space would render wrong — errors (publishing is refused while there is one) and warnings — and its ' +
        'shorter ways to the same page, each with what to write instead: the builder’s Space check, whole. A batch ' +
        'answers only what it brought; read this to know what the space already has'
    ],
    [
      'Space instructions',
      instructionsUri,
      'What this space’s people ask of every agent that works on it: their notes, and their skills by when to use each'
    ],
    [
      'Data',
      `plitzi://data/${placeSegment(env)}`,
      'The space’s own data: JSON files its server providers read as `/data/<file>`, never served — which files there are'
    ],
    // Aliases under the plitzi://schema/{env} root, so the analogous shape agents reach for also resolves (I3).
    [
      'Style definitions (schema alias)',
      `plitzi://schema/${placeSegment(env)}/definitions`,
      'Alias of plitzi://definitions/{env}'
    ],
    [
      'Style variables (schema alias)',
      `plitzi://schema/${placeSegment(env)}/style-variables`,
      'Alias of plitzi://style-variables/{env}'
    ],
    [
      'Schema variables (schema alias)',
      `plitzi://schema/${placeSegment(env)}/schema-variables`,
      'Alias of plitzi://schema-variables/{env}'
    ]
  ];
  // The history is not part of the space document, so it is read through its own adapter rather than `emit`.
  if (readChanges) {
    const emitChanges = async (uri: string, query: SSRChangeQuery) => {
      const start = performance.now();
      try {
        const page = await readChanges(query);
        log.resourceRead(uri, performance.now() - start);

        return jsonContents(uri, { data: page });
      } catch (error) {
        throw readFailed(uri, start, error);
      }
    };

    server.registerResource(
      'Change history',
      changesUri(env),
      {
        description:
          'Read-only: the latest changes to this space, newest first — who made each (a person, an agent, the autofix), ' +
          'from where, and every element, class or token it touched, whole, before and after',
        mimeType: 'application/json'
      },
      () => emitChanges(changesUri(env), { limit: CHANGES_PAGE })
    );
    server.registerResource(
      'Change history of one entity',
      new ResourceTemplate(`${changesUri(env)}/{id}`, { list: undefined }),
      {
        description: 'Read-only: the changes that touched one element, class, token or font, newest first',
        mimeType: 'application/json'
      },
      (uri: URL, { id }) => emitChanges(uri.href, { entityId: decodeURIComponent(String(id)), limit: CHANGES_PAGE })
    );
  }

  for (const [name, uri, description] of fixed) {
    server.registerResource(name, uri, { description, mimeType: 'application/json' }, () => emit(uri));
  }

  const templates: Array<[string, string, string]> = [
    ['Element type', typeUri('{type}'), 'One element type: what it is for, its props, slots and default style'],
    [
      'Page',
      `plitzi://schema/${placeSegment(env)}/pages/{ref}`,
      'One page (or LAYOUT shell) as a skeleton tree (ref/type/label/children), no props'
    ],
    [
      'Page styles',
      `plitzi://schema/${placeSegment(env)}/pages/{ref}/styles`,
      'Every style a page uses in one read: class definitions its elements attach (with CSS) + global styles'
    ],
    [
      'Element',
      `plitzi://schema/${placeSegment(env)}/elements/{ref}`,
      'One element in full detail (props, style), by name'
    ],
    ['Folder', `plitzi://folders/${placeSegment(env)}/{ref}`, 'One page folder (name, slug, parentId) by folder id'],
    [
      'Connector',
      `plitzi://connectors/${placeSegment(env)}/{ref}`,
      'One connector manifest in full: baseUrl, auth template, every read/write endpoint and its response mapping'
    ],
    [
      'Server action',
      `plitzi://actions/${placeSegment(env)}/{ref}`,
      'One action document in full: its access rule, triggers, declared credentials and connectors, and every step'
    ],
    [
      'Space map: one chain',
      `plitzi://map/${placeSegment(env)}/{ref}`,
      'One card’s chain: a page (`page:<id>`), what it runs and what that reaches; an action (`action:<id>`), the ' +
        'pages that run it and what it reaches; a resource (`resource:<id>`), the actions that reach it and the pages ' +
        'that run them'
    ],
    ['Function file', `plitzi://functions/${placeSegment(env)}/{+path}`, 'One file of the space’s functions, whole'],
    [
      'Space instructions file',
      instructionFileUri('{+path}'),
      'One file of the space’s instructions, whole: its notes, a skill, or what a skill refers to'
    ],
    ['Data file', `plitzi://data/${placeSegment(env)}/{+path}`, 'One file of the space’s data, parsed'],
    ['Style definition', `plitzi://definitions/${placeSegment(env)}/{ref}`, 'One style definition (CSS) by class ref'],
    [
      'Global style',
      `plitzi://global-styles/${placeSegment(env)}/{componentType}`,
      'The site-wide CSS applied to every element of one type'
    ],
    [
      'Id style',
      `plitzi://id-styles/${placeSegment(env)}/{targetId}`,
      'The CSS of an id rule (#id) targeting a single element'
    ],
    [
      'Style variables by category',
      `plitzi://style-variables/${placeSegment(env)}/{category}`,
      'Design tokens for one category'
    ],
    [
      'Font',
      `plitzi://fonts/${placeSegment(env)}/{family}`,
      'One font family the space loads: its source, fallback and files'
    ],
    // Aliases under plitzi://schema/{env} (I3).
    [
      'Style definition (schema alias)',
      `plitzi://schema/${placeSegment(env)}/definitions/{ref}`,
      'Alias of plitzi://definitions/{env}/{ref}'
    ],
    [
      'Layout',
      `plitzi://schema/${placeSegment(env)}/layouts/{ref}`,
      'One layout as a skeleton tree: alias of plitzi://schema/{env}/pages/{ref}'
    ],
    [
      'Component',
      `plitzi://schema/${placeSegment(env)}/components/{ref}`,
      'One component as a skeleton tree: alias of plitzi://schema/{env}/pages/{ref}'
    ],
    [
      'Style variables by category (schema alias)',
      `plitzi://schema/${placeSegment(env)}/style-variables/{category}`,
      'Alias of plitzi://style-variables/{env}/{category}'
    ]
  ];
  for (const [name, tpl, description] of templates) {
    server.registerResource(
      name,
      new ResourceTemplate(tpl, { list: undefined }),
      { description, mimeType: 'application/json' },
      (uri: URL) => emit(uri.href)
    );
  }
};
