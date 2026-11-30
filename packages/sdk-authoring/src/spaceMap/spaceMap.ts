import { isInstance } from '@plitzi/sdk-schema';
import { actionTriggers } from '@plitzi/sdk-shared/actions';
import { getPaths, matchPath } from '@plitzi/sdk-shared/navigation';

import { elementReferences } from './references';
import { taskReach } from './resources';

import type { TreeReference } from './references';
import type {
  SpaceMap,
  SpaceMapAction,
  SpaceMapCall,
  SpaceMapInput,
  SpaceMapLink,
  SpaceMapMissing,
  SpaceMapOrigin,
  SpaceMapResource,
  SpaceMapThrough,
  SpaceMapTrigger,
  SpaceMapUse
} from './types';
import type { ActionDocument, Element } from '@plitzi/sdk-shared';

/** A tree of the document: a page, a layout or a component, with its elements. */
type Tree = { kind: 'page' | 'layout' | 'component'; id: string; label: string; elements: Element[] };

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** A trigger step's action is its type; one the platform does not know is the deployment's own (`custom`). */
const TRIGGER_TYPES: readonly SpaceMapTrigger['type'][] = ['call', 'webhook', 'schedule', 'later', 'render', 'custom'];

/** Every tree of the document: its pages and layouts (`flat`, by their roots) and its components (each its own flat). */
const treesOf = (schema: SpaceMapInput['schema']): Tree[] => {
  const pageIds = new Set(schema.pages);
  const byRoot = new Map<string, Element[]>();
  for (const element of Object.values(schema.flat)) {
    const root = element.definition.rootId || element.id;
    byRoot.set(root, [...(byRoot.get(root) ?? []), element]);
  }

  const rootTrees = [...byRoot].flatMap(([root, elements]): Tree[] => {
    const rootElement = schema.flat[root] as Element | undefined;
    if (pageIds.has(root)) {
      return [{ kind: 'page', id: root, label: text(rootElement?.attributes.name) || root, elements }];
    }

    return rootElement?.definition.type === 'layoutContainer'
      ? [{ kind: 'layout', id: root, label: rootElement.definition.label || root, elements }]
      : [];
  });
  const componentTrees = Object.values(schema.components).map((component): Tree => ({
    kind: 'component',
    id: component.id,
    label: component.label || component.id,
    elements: Object.values(component.flat)
  }));

  return [...rootTrees, ...componentTrees];
};

/**
 * The pages each tree is drawn on, and how: a page on itself; a layout on every page that renders in it; a component on
 * every page one of its instances reaches — placed on the page, in its layout or inside another component.
 */
const pagesOfTrees = (schema: SpaceMapInput['schema'], trees: Tree[]) => {
  const layoutPages = new Map<string, string[]>();
  for (const pageId of schema.pages) {
    const layout = text((schema.flat[pageId] as Element | undefined)?.attributes.layout);
    if (layout) {
      layoutPages.set(layout, [...(layoutPages.get(layout) ?? []), pageId]);
    }
  }

  const placedIn = new Map<string, Tree[]>();
  for (const tree of trees) {
    for (const element of tree.elements) {
      if (isInstance(element)) {
        const component = text(element.attributes.referenceId);
        placedIn.set(component, [...(placedIn.get(component) ?? []), tree]);
      }
    }
  }

  const resolved = new Map<string, Set<string>>();
  const pagesOf = (tree: Tree, seen: ReadonlySet<string> = new Set()): Set<string> => {
    const known = resolved.get(tree.id);
    if (known) {
      return known;
    }

    if (seen.has(tree.id)) {
      return new Set();
    }

    const visiting = new Set([...seen, tree.id]);
    const pages =
      tree.kind === 'page'
        ? new Set([tree.id])
        : tree.kind === 'layout'
          ? new Set(layoutPages.get(tree.id) ?? [])
          : new Set((placedIn.get(tree.id) ?? []).flatMap(host => [...pagesOf(host, visiting)]));
    resolved.set(tree.id, pages);

    return pages;
  };

  return (tree: Tree) => pagesOf(tree);
};

/** Each trigger of an action, as the map says it. */
const triggersOf = (document: ActionDocument): SpaceMapTrigger[] =>
  actionTriggers(document).map(node => {
    const params = node.params;
    const type = TRIGGER_TYPES.find(known => known === node.action) ?? 'custom';
    const cron = text(params.cron);
    const timezone = text(params.timezone);
    const access = text(params.access);
    const name = text(params.name);

    return {
      type,
      enabled: node.enabled,
      ...(access ? { access } : {}),
      ...(cron ? { cron } : {}),
      ...(timezone ? { timezone } : {}),
      ...(type === 'webhook' ? { signed: text(params.signatureCredential) !== '' } : {}),
      ...(name ? { name } : {})
    };
  });

/**
 * Where the map files an action: what the pages run first, then what feeds their data, then what runs on its own — a
 * clock, a sender outside, the platform, the deployment — and last what nothing starts.
 */
const originOf = (triggers: SpaceMapTrigger[], hooks: string[], calls: SpaceMapCall[]): SpaceMapOrigin => {
  const types = new Set(triggers.map(trigger => trigger.type));
  if (calls.some(call => call.via === 'flow')) {
    return 'pages';
  }

  if (calls.length > 0) {
    return 'data';
  }

  if (types.has('schedule')) {
    return 'schedule';
  }

  if (types.has('webhook')) {
    return 'webhook';
  }

  if (hooks.length > 0 || types.has('later')) {
    return 'hook';
  }

  return types.has('custom') ? 'custom' : 'unused';
};

const unique = <T>(values: T[]): T[] => [...new Set(values)];

/**
 * The space as a map, read off its document and its server actions: which actions each page runs — from a flow, or for
 * its data — and through which layout or component; the ways between pages (links, `navigate`, redirects); how every
 * action is started — the pages, a clock, a webhook, a tenant's hook — and what each one reaches: its kept data, its
 * settings, a database, an outside host, the space's own code. A reference to an action or a page the space does not
 * have is said in `missing`, never dropped. What a template builds is not a reference a map can follow, and is left out.
 */
export const spaceMapOf = ({ schema, actions }: SpaceMapInput): SpaceMap => {
  const trees = treesOf(schema);
  const pagesOf = pagesOfTrees(schema, trees);
  const actionIds = new Set(actions.map(action => action.identifier));
  const pageRecords = Object.fromEntries(
    schema.pages.flatMap(id => (id in schema.flat ? [[id, schema.flat[id]] as const] : []))
  );
  // Each address's routes: a space that serves tenants answers one path with another page under a tenant (`/`, the
  // tenant's home) than at its own address (`/`, the product's) — a link is followed where the page it is on is served.
  const tables = (schema.settings?.tenants === undefined ? [undefined] : [true, false]).map(underTenant =>
    getPaths(pageRecords, schema.pageFolders, undefined, false, underTenant).filter(path => !path.notFound)
  );
  const tablesOf = (from: string) => {
    const serving = tables.filter(table => table.some(path => path.pageId === from));

    // A layout or a component no page draws is served nowhere: every address is where it could be.
    return serving.length > 0 ? serving : tables;
  };
  /** The pages a written reference reaches from a page: the one it names, or the one each address answers its path with. */
  const targetsOf = (target: { page: string } | { path: string }, from: string): string[] => {
    if ('page' in target) {
      return target.page in pageRecords ? [target.page] : [];
    }

    return unique(
      tablesOf(from).flatMap(
        table =>
          table.find(candidate => matchPath({ path: candidate.path, end: candidate.path !== '*' }, target.path))
            ?.pageId ?? []
      )
    );
  };

  const calls: SpaceMapCall[] = [];
  const links: SpaceMapLink[] = [];
  const missing: SpaceMapMissing[] = [];
  const missed = new Set<string>();
  const miss = (entry: SpaceMapMissing) => {
    const key = `${entry.kind}:${entry.name}:${entry.from}:${entry.elementId ?? ''}`;
    if (!missed.has(key)) {
      missed.add(key);
      missing.push(entry);
    }
  };

  const addReference = (
    reference: TreeReference,
    element: Element,
    owners: string[],
    drawn: boolean,
    through: SpaceMapThrough | undefined
  ) => {
    if (reference.kind === 'call') {
      if (!actionIds.has(reference.action)) {
        owners.forEach(from => miss({ kind: 'action', name: reference.action, from, elementId: element.id }));

        return;
      }

      if (drawn) {
        const { action, via, elementId, event } = reference;
        owners.forEach(page =>
          calls.push({ page, action, via, elementId, ...(event ? { event } : {}), ...(through ? { through } : {}) })
        );
      }

      return;
    }

    const { target } = reference;
    for (const from of owners) {
      const reached = targetsOf(target, from);
      if (reached.length === 0) {
        miss({ kind: 'page', name: 'page' in target ? target.page : target.path, from, elementId: element.id });
      } else if (drawn) {
        reached
          .filter(to => to !== from)
          .forEach(to =>
            links.push({ from, to, via: reference.via, elementId: element.id, ...(through ? { through } : {}) })
          );
      }
    }
  };

  for (const tree of trees) {
    const through: SpaceMapThrough | undefined =
      tree.kind === 'page' ? undefined : { kind: tree.kind, id: tree.id, label: tree.label };
    const pages = [...pagesOf(tree)];
    // A tree no page draws still refers to things: what it names that is not there is said against the tree.
    const owners = pages.length > 0 ? pages : [tree.id];
    for (const element of tree.elements) {
      for (const reference of elementReferences(element)) {
        addReference(reference, element, owners, pages.length > 0, through);
      }
    }
  }

  for (const pageId of schema.pages) {
    const attributes = (schema.flat[pageId] as Element | undefined)?.attributes ?? {};
    const redirect = text(attributes.unauthorizedPageRedirect);
    if (text(attributes.unauthorizedBehaviour) !== 'redirect' || !redirect || /^[a-z]+:|^\/\//i.test(redirect)) {
      continue;
    }

    const reached = targetsOf(
      redirect in pageRecords ? { page: redirect } : { path: redirect.startsWith('/') ? redirect : `/${redirect}` },
      pageId
    );
    if (reached.length === 0) {
      miss({ kind: 'page', name: redirect, from: pageId });
    }

    reached.filter(to => to !== pageId).forEach(to => links.push({ from: pageId, to, via: 'redirect' }));
  }

  const hooksOf = new Map<string, string[]>();
  for (const [event, action] of Object.entries(schema.settings?.tenants?.hooks ?? {})) {
    if (typeof action === 'string' && action) {
      hooksOf.set(action, [...(hooksOf.get(action) ?? []), event]);
      if (!actionIds.has(action)) {
        miss({ kind: 'action', name: action, from: `hook:${event}` });
      }
    }
  }

  const resources = new Map<string, SpaceMapResource>();
  const uses = new Map<string, SpaceMapUse>();
  const mapActions = actions.map((action): SpaceMapAction => {
    const triggers = triggersOf(action.document);
    const hooks = hooksOf.get(action.identifier) ?? [];
    const own = calls.filter(call => call.action === action.identifier);
    for (const node of Object.values(action.document.nodes)) {
      const reach = node.type === 'task' ? taskReach(node.action, node.params) : undefined;
      if (!reach) {
        continue;
      }

      const resource = resources.get(reach.id) ?? { id: reach.id, kind: reach.kind, label: reach.label, details: [] };
      if (reach.detail && !resource.details.includes(reach.detail)) {
        resource.details.push(reach.detail);
      }

      resources.set(reach.id, resource);
      const key = `${action.identifier}→${reach.id}`;
      const use = uses.get(key) ?? { action: action.identifier, resource: reach.id, tasks: [], writes: false };
      uses.set(key, {
        ...use,
        tasks: use.tasks.includes(node.action) ? use.tasks : [...use.tasks, node.action],
        writes: use.writes || reach.writes
      });
    }

    const description = text(action.document.description);

    return {
      id: action.identifier,
      name: action.name || action.identifier,
      ...(description ? { description } : {}),
      origin: originOf(triggers, hooks, own),
      triggers,
      hooks,
      calledBy: unique(own.map(call => call.page))
    };
  });

  return {
    actions: mapActions,
    calls,
    links: links.filter(
      (link, index) =>
        links.findIndex(other => other.from === link.from && other.to === link.to && other.via === link.via) === index
    ),
    resources: [...resources.values()].sort((a, b) => a.label.localeCompare(b.label)),
    uses: [...uses.values()],
    missing
  };
};
