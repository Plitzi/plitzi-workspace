import type {
  MapActionEntry,
  MapEntry,
  MapGroup,
  MapArrow,
  MapGroupKind,
  MapLayer,
  MapResourceEntry,
  SitemapEntry
} from '../types';
import type { TreeCanvasFrameTone, TreeCanvasLink } from '@plitzi/plitzi-ui/TreeCanvas';
import type { SpaceMap, SpaceMapOrigin } from '@plitzi/sdk-authoring';

/**
 * Each frame's tint, by what it holds: the pages plain, what they run in the violet of a flow's arrow, what runs on its
 * own in blue, what the actions reach in green — so no two kinds of frame read as one.
 */
export const FRAME_TONES: Record<MapGroupKind, TreeCanvasFrameTone> = {
  site: 'neutral',
  pages: 'primary',
  data: 'primary',
  schedule: 'info',
  webhook: 'info',
  hook: 'info',
  custom: 'info',
  unused: 'info',
  reach: 'success'
};

/** Each frame of actions, in the order the map reads: what the pages run first, what runs on its own after. */
const ACTION_GROUPS: { origin: SpaceMapOrigin; title: string; says: string; icon: string; layer: MapLayer }[] = [
  {
    origin: 'pages',
    title: 'Run by pages',
    says: 'A click, a form or a page load runs them',
    icon: 'fa-solid fa-bolt',
    layer: 'actions'
  },
  {
    origin: 'data',
    title: 'Data for pages',
    says: 'Read by a server provider while the page is built',
    icon: 'fa-solid fa-server',
    layer: 'actions'
  },
  {
    origin: 'schedule',
    title: 'On a clock',
    says: 'Run on their schedule, with nobody asking',
    icon: 'fa-regular fa-clock',
    layer: 'ownRuns'
  },
  {
    origin: 'webhook',
    title: 'From outside',
    says: 'Another service calls their webhook',
    icon: 'fa-solid fa-plug-circle-bolt',
    layer: 'ownRuns'
  },
  {
    origin: 'hook',
    title: 'Started by the platform',
    says: 'A tenant’s event, or a run started for later',
    icon: 'fa-regular fa-bell',
    layer: 'ownRuns'
  },
  {
    origin: 'custom',
    title: 'The deployment’s own',
    says: 'Mounted by the server that runs the space',
    icon: 'fa-solid fa-gears',
    layer: 'ownRuns'
  },
  {
    origin: 'unused',
    title: 'Started by nothing',
    says: 'No page runs them and nothing else starts them',
    icon: 'fa-regular fa-circle-pause',
    layer: 'ownRuns'
  }
];

export const actionEntryId = (identifier: string): string => `action:${identifier}`;

export const resourceEntryId = (id: string): string => `resource:${id}`;

const groupId = (kind: MapGroupKind): string => `group:${kind}`;

/** The frame a space that serves no tenants draws its pages in: its own top level, where a page dropped goes there. */
export const PAGES_GROUP_ID = groupId('site');

export type MapChain = { nodes: ReadonlySet<string>; links: ReadonlySet<string> };

export type MapView = {
  items: MapEntry[];
  links: TreeCanvasLink[];
  /**
   * What an entry is part of, along the links drawn: back to whatever leads to it and on to whatever it leads to, through
   * the actions run and what they reach — a resource, every action that reaches it and every page that runs one — and
   * the pages it is a step away from. What stays lit while it is selected or pointed at.
   */
  chainOf: (id: string) => MapChain;
};

const pairKey = (from: string, to: string, kind: string) => `${kind}:${from}→${to}`;

/**
 * Each entry's chain, worked out once it is asked for: on along what runs and is reached (a page → its actions → what
 * they reach), back along it (a resource ← its actions ← the pages that run them), and a step along the ways between
 * pages.
 */
const chainsOf = (links: TreeCanvasLink[], ways: ReadonlySet<string>): ((id: string) => MapChain) => {
  const forward = new Map<string, TreeCanvasLink[]>();
  const backward = new Map<string, TreeCanvasLink[]>();
  for (const link of links.filter(entry => !ways.has(entry.id))) {
    forward.set(link.from, [...(forward.get(link.from) ?? []), link]);
    backward.set(link.to, [...(backward.get(link.to) ?? []), link]);
  }

  const known = new Map<string, MapChain>();

  return (id: string) => {
    const kept = known.get(id);
    if (kept) {
      return kept;
    }

    const nodes = new Set([id]);
    const lit = new Set<string>();
    const walk = (along: Map<string, TreeCanvasLink[]>, next: (link: TreeCanvasLink) => string) => {
      const queue = [id];
      const seen = new Set(queue);
      for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
        for (const link of along.get(at) ?? []) {
          const reached = next(link);
          lit.add(link.id);
          nodes.add(reached);
          if (!seen.has(reached)) {
            seen.add(reached);
            queue.push(reached);
          }
        }
      }
    };
    walk(forward, link => link.to);
    walk(backward, link => link.from);
    for (const link of links) {
      if (ways.has(link.id) && (link.from === id || link.to === id)) {
        lit.add(link.id);
        nodes.add(link.from === id ? link.to : link.from);
      }
    }

    const chain = { nodes, links: lit };
    known.set(id, chain);

    return chain;
  };
};

/**
 * The map as it is drawn: the site's pages — each site a frame, or one frame of them all — then a frame for each way
 * actions start, then what they reach; and the links between them of every layer switched on. A layer off takes its
 * frames and its links with it; an action whose frame is off is not drawn, and nor are the links to it.
 */
export const mapOf = (
  sitemap: SitemapEntry[],
  bySite: boolean,
  spaceMap: SpaceMap | undefined,
  layers: ReadonlySet<MapLayer>,
  hiddenArrows: ReadonlySet<MapArrow> = new Set()
): MapView => {
  const pagesFrame: MapEntry[] = bySite
    ? sitemap
    : [
        {
          type: 'group',
          id: PAGES_GROUP_ID,
          kind: 'site',
          title: 'Pages',
          says: 'Every page of the site, in its folders',
          icon: 'fa-regular fa-file',
          children: sitemap
        }
      ];
  if (!spaceMap) {
    return { items: pagesFrame, links: [], chainOf: id => ({ nodes: new Set([id]), links: new Set() }) };
  }

  const resourceLabels = new Map(spaceMap.resources.map(resource => [resource.id, resource.label]));
  const shownActions = new Set<string>();
  const actionFrames = ACTION_GROUPS.filter(group => layers.has(group.layer)).flatMap((group): MapGroup[] => {
    const children = spaceMap.actions
      .filter(action => action.origin === group.origin)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((action): MapActionEntry => {
        const uses = spaceMap.uses.filter(use => use.action === action.id);
        shownActions.add(action.id);

        return {
          type: 'action',
          id: actionEntryId(action.id),
          action,
          reaches: uses.map(use => resourceLabels.get(use.resource) ?? use.resource),
          writes: uses.some(use => use.writes)
        };
      });

    return children.length === 0
      ? []
      : [
          {
            type: 'group',
            id: groupId(group.origin),
            kind: group.origin,
            title: group.title,
            says: group.says,
            icon: group.icon,
            children
          }
        ];
  });

  const reachShown = layers.has('reach') && spaceMap.resources.length > 0;
  const reachFrame: MapGroup[] = reachShown
    ? [
        {
          type: 'group',
          id: groupId('reach'),
          kind: 'reach',
          title: 'What actions reach',
          says: 'Their kept data and settings, the services they call, the space’s own code',
          icon: 'fa-solid fa-database',
          children: spaceMap.resources.map((resource): MapResourceEntry => {
            const uses = spaceMap.uses.filter(use => use.resource === resource.id && shownActions.has(use.action));

            return {
              type: 'resource',
              id: resourceEntryId(resource.id),
              resource,
              usedBy: uses.length,
              writtenBy: uses.filter(use => use.writes).length
            };
          })
        }
      ]
    : [];

  const links = new Map<string, TreeCanvasLink>();
  // The ways between pages are a step, never a chain: followed on, one page would light the whole site.
  const ways = new Set<string>();
  const add = (kind: MapArrow, link: TreeCanvasLink) => {
    if (!hiddenArrows.has(kind) && !links.has(link.id)) {
      links.set(link.id, link);
    }
  };

  for (const call of spaceMap.calls) {
    if (shownActions.has(call.action)) {
      const to = actionEntryId(call.action);
      add(call.via === 'flow' ? 'runs' : 'data', {
        id: pairKey(call.page, to, call.via),
        from: call.page,
        to,
        tone: call.via === 'flow' ? 'primary' : 'info'
      });
    }
  }

  if (layers.has('navigation')) {
    for (const link of spaceMap.links) {
      const redirect = link.via === 'redirect';
      ways.add(pairKey(link.from, link.to, redirect ? 'redirect' : 'way'));
      add(redirect ? 'redirect' : 'leads', {
        id: pairKey(link.from, link.to, redirect ? 'redirect' : 'way'),
        from: link.from,
        to: link.to,
        tone: 'neutral',
        dashed: redirect
      });
    }
  }

  if (reachShown) {
    for (const use of spaceMap.uses) {
      if (shownActions.has(use.action)) {
        const from = actionEntryId(use.action);
        const to = resourceEntryId(use.resource);
        add(use.writes ? 'writes' : 'reads', {
          id: pairKey(from, to, 'use'),
          from,
          to,
          tone: use.writes ? 'warning' : 'success'
        });
      }
    }
  }

  return {
    items: [...pagesFrame, ...actionFrames, ...reachFrame],
    links: [...links.values()],
    chainOf: chainsOf([...links.values()], ways)
  };
};
