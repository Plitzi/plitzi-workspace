import { spaceMapChain } from '@plitzi/sdk-authoring';

import { ORIGIN_ICONS } from './cardTones';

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
import type { SpaceMap, SpaceMapOrigin, SpaceMapRef } from '@plitzi/sdk-authoring';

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
    icon: ORIGIN_ICONS.pages,
    layer: 'actions'
  },
  {
    origin: 'data',
    title: 'Data for pages',
    says: 'Read by a server provider while the page is built',
    icon: ORIGIN_ICONS.data,
    layer: 'actions'
  },
  {
    origin: 'schedule',
    title: 'On a clock',
    says: 'Run on their schedule, with nobody asking',
    icon: ORIGIN_ICONS.schedule,
    layer: 'ownRuns'
  },
  {
    origin: 'webhook',
    title: 'From outside',
    says: 'Another service calls their webhook',
    icon: ORIGIN_ICONS.webhook,
    layer: 'ownRuns'
  },
  {
    origin: 'hook',
    title: 'Started by the platform',
    says: 'A tenant’s event, or a run started for later',
    icon: ORIGIN_ICONS.hook,
    layer: 'ownRuns'
  },
  {
    origin: 'custom',
    title: 'The deployment’s own',
    says: 'Mounted by the server that runs the space',
    icon: ORIGIN_ICONS.custom,
    layer: 'ownRuns'
  },
  {
    origin: 'unused',
    title: 'Started by nothing',
    says: 'No page runs them and nothing else starts them',
    icon: ORIGIN_ICONS.unused,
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

/** The ids of every page the sitemap draws, folded or not. */
const pageIdsOf = (entries: SitemapEntry[]): Set<string> =>
  new Set(entries.flatMap(entry => (entry.type === 'page' ? [entry.id] : [...pageIdsOf(entry.children)])));

/**
 * Each entry's chain, as `spaceMapChain` says it — the one answer the map and the MCP give — kept to the links the map
 * draws: a layer or a kind of arrow switched off takes its part of the chain with it.
 */
const chainsOf = (
  spaceMap: SpaceMap,
  pageIds: ReadonlySet<string>,
  drawn: ReadonlyMap<string, TreeCanvasLink>
): ((id: string) => MapChain) => {
  const known = new Map<string, MapChain>();
  const refOf = (id: string): SpaceMapRef | undefined => {
    if (id.startsWith('action:')) {
      return { kind: 'action', id: id.slice('action:'.length) };
    }

    if (id.startsWith('resource:')) {
      return { kind: 'resource', id: id.slice('resource:'.length) };
    }

    return pageIds.has(id) ? { kind: 'page', id } : undefined;
  };

  return (id: string) => {
    const kept = known.get(id);
    if (kept) {
      return kept;
    }

    const ref = refOf(id);
    const chain = ref ? spaceMapChain(spaceMap, ref) : undefined;
    const ids = chain
      ? [
          ...chain.calls.map(call => pairKey(call.page, actionEntryId(call.action), call.via)),
          ...chain.uses.map(use => pairKey(actionEntryId(use.action), resourceEntryId(use.resource), 'use')),
          ...chain.links.map(link => pairKey(link.from, link.to, link.via === 'redirect' ? 'redirect' : 'way'))
        ]
      : [];
    const links = new Set(ids.filter(link => drawn.has(link)));
    const nodes = new Set([
      id,
      ...[...links].flatMap(link => [drawn.get(link)?.from ?? id, drawn.get(link)?.to ?? id])
    ]);
    const result = { nodes, links };
    known.set(id, result);

    return result;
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
    chainOf: chainsOf(spaceMap, pageIdsOf(sitemap), links)
  };
};
