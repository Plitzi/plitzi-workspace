import { defineAction } from '@plitzi/sdk-authoring';

import type { Space } from '../helpers';
import type { ElementInteraction, Schema, Style } from '@plitzi/sdk-shared';

/**
 * A space as large as a busy one, deterministic so a measurement compares across commits: `pages` pages of
 * `elementsPerPage` containers in a balanced tree, over `definitions` classes. What the benchmark (`mcp.bench.ts`) times
 * and the answers' budget (`budgets.test.ts`) measures.
 */
const BRANCH = 4; // children per node → a balanced tree of depth ~log4(elementsPerPage)

export const largeSpace = (pages: number, elementsPerPage: number, definitions: number): Space => {
  const flat: Record<string, unknown> = {};
  const pageIds: string[] = [];

  for (let pi = 0; pi < pages; pi++) {
    const pageId = `home-${pi}`;
    pageIds.push(pageId);
    const nodes: { id: string; items: string[] }[] = [{ id: pageId, items: [] }];

    for (let n = 1; n <= elementsPerPage; n++) {
      const id = `el-${pi}-${n}`;
      const parent = nodes[Math.floor((n - 1) / BRANCH)];
      parent.items.push(id);
      const node = { id, items: [] as string[] };
      nodes.push(node);
      flat[id] = {
        id,
        attributes: { subType: 'div', title: `Box ${n}` },
        definition: {
          rootId: pageId,
          parentId: parent.id,
          label: `Container ${n}`,
          type: 'container',
          items: node.items,
          styleSelectors: { base: `box-${n % definitions}` }
        }
      };
    }

    flat[pageId] = {
      id: pageId,
      attributes: { slug: `/p${pi}`, name: `Page ${pi}`, default: pi === 0 },
      definition: {
        rootId: pageId,
        label: `Page ${pi}`,
        type: 'page',
        items: nodes[0].items,
        styleSelectors: { base: 'page-x' }
      }
    };
  }

  const schema = {
    flat,
    definition: { name: 'Bench', permanentUrl: '' },
    variables: [{ name: 'apiUrl', category: 'general', type: 'text', value: 'https://api', subValues: [] }],
    settings: { customCss: '' },
    pages: pageIds,
    pageFolders: [],
    components: {}
  } as unknown as Schema;

  const desktop: Record<string, unknown> = {};
  for (let d = 0; d < definitions; d++) {
    desktop[`box-${d}`] = {
      name: `box-${d}`,
      type: 'class',
      attributes: { base: { default: { display: 'flex', 'font-size': `${12 + (d % 8)}px` } } },
      cache: ''
    };
  }

  const style = {
    platform: { desktop, tablet: {}, mobile: {} },
    theme: { default: 'system', schemes: ['light', 'dark'] },
    variables: { color: { foreground: { light: '#000', dark: '#fff', default: '#000' } } },
    cache: ''
  } as unknown as Style;

  return { schema, style, connectors: [], actions: [] };
};

/** One flow of an element: its trigger and the `runServerAction` step it starts, as an element's `interactions` hold. */
const callFlow = (elementId: string, flowId: string, actionId: string): Record<string, ElementInteraction> => ({
  [`${flowId}-on`]: {
    id: `${flowId}-on`,
    title: 'On Click',
    type: 'trigger',
    action: 'onClick',
    params: {},
    preview: {},
    elementId,
    beforeNode: '',
    afterNode: `${flowId}-run`,
    flowId,
    enabled: true
  },
  [`${flowId}-run`]: {
    id: `${flowId}-run`,
    title: 'Run Server Action',
    type: 'globalCallback',
    action: 'runServerAction',
    params: { actionId, mode: 'await', input: {} },
    preview: {},
    elementId: 'space',
    beforeNode: `${flowId}-on`,
    afterNode: '',
    flowId,
    enabled: true
  }
});

/**
 * The large space with as many server actions as a busy product's — Turnero has 55 — so what is read of its map is
 * measured on one: most run by two pages each from a click, some read for a page's data, the rest on a clock or from a
 * webhook; each reaches its kept data, an outside host, now and then its mail, and the space's own code. Every page leads
 * to the next. A separate space: the other answers are measured on the large one as it was.
 */
export const largeSpaceWithActions = (
  pages: number,
  elementsPerPage: number,
  definitions: number,
  actions: number
): Space => {
  const space = largeSpace(pages, elementsPerPage, definitions);
  const flat = space.schema.flat;
  const element = (page: number, n: number) => flat[`el-${String(page % pages)}-${String(1 + (n % elementsPerPage))}`];

  const entries = Array.from({ length: actions }, (_, i) => {
    const kind = i % 10 === 0 ? 'schedule' : i % 10 === 1 ? 'webhook' : i % 10 === 2 ? 'render' : 'call';
    const trigger =
      kind === 'schedule'
        ? { type: 'schedule' as const, cron: '0 3 * * *' }
        : kind === 'webhook'
          ? { type: 'webhook' as const, access: 'public' as const }
          : kind === 'render'
            ? { type: 'render' as const, access: 'public' as const }
            : { type: 'call' as const, access: 'session' as const };

    return defineAction({
      id: `action-${String(i)}`,
      name: `Action ${String(i)}`,
      trigger,
      steps: [
        { id: 'kept', task: i % 2 ? 'kv.set' : 'kv.get', params: { key: `k-${String(i)}`, value: '1' } },
        {
          id: 'asked',
          task: 'http.request',
          params: { url: `https://api${String(i % 4)}.example.com/v1/x`, method: i % 3 ? 'GET' : 'POST' }
        },
        ...(i % 5 === 0
          ? [
              {
                id: 'told',
                task: 'email.send',
                params: { credential: 'mail', to: 'a@b.example', subject: 'x', text: 'y' }
              }
            ]
          : []),
        { id: 'priced', task: `shop.task${String(i % 6)}`, params: {} }
      ],
      output: '{"ok": true}'
    });
  });

  entries.forEach((entry, i) => {
    if (i % 10 === 2) {
      const provider = element(i, 2);
      provider.definition = { ...provider.definition, type: 'apiContainer' };
      provider.attributes = { ...provider.attributes, action: entry.id };
    } else if (i % 10 > 2) {
      for (const page of [i, i + 7]) {
        const host = element(page, 4 + i);
        host.definition = {
          ...host.definition,
          interactions: {
            ...host.definition.interactions,
            ...callFlow(host.id, `flow-${String(i)}-${String(page)}`, entry.id)
          }
        };
      }
    }
  });

  for (let page = 0; page < pages; page++) {
    const way = element(page, 3);
    way.definition = { ...way.definition, type: 'link' };
    way.attributes = { ...way.attributes, mode: 'page', href: `home-${String((page + 1) % pages)}` };
  }

  return { ...space, actions: entries };
};
