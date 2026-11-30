import type { ComponentDefinition, InitialItem, PluginManifest } from '@plitzi/sdk-shared';

const MANIFEST: PluginManifest = {
  assets: {},
  assetsSettings: {},
  author: 'Plitzi',
  definition: {
    name: 'Elements',
    backgroundColor: '#000000',
    category: 'basic',
    icon: '',
    license: 'MIT',
    owner: 'Plitzi',
    verified: true,
    website: 'https://plitzi.com'
  },
  pluginSchema: {},
  root: '',
  runtime: { module: './main', scope: 'elements' },
  created: '2026-11-11T00:00:00Z',
  updated: '2026-11-11T00:00:00Z',
  version: '1.0.0'
};

/** An element of the catalog as the panel reads one: its type, label, category, and what it starts with. */
export const definitionOf = (
  type: string,
  {
    label = type,
    category = 'basic',
    description,
    items,
    initialItems,
    canDragDrop,
    ancestorType,
    attributes = {}
  }: {
    label?: string;
    category?: string;
    description?: string;
    items?: string[];
    initialItems?: InitialItem[];
    canDragDrop?: boolean;
    ancestorType?: string;
    attributes?: Record<string, unknown>;
  } = {}
): ComponentDefinition => ({
  type,
  attributes,
  defaultStyle: {
    name: type,
    displayMode: 'desktop',
    style: {},
    bindingsAllowed: { attributes: [], initialState: [] }
  },
  builder: canDragDrop === undefined ? {} : { canDragDrop },
  definition: {
    type,
    label,
    rootId: '',
    styleSelectors: { base: '' },
    ...(items ? { items } : {}),
    ...(description ? { description } : {})
  },
  ...(initialItems ? { initialItems } : {}),
  ...(ancestorType ? { ancestorType } : {}),
  assets: [],
  assetsSettings: [],
  manifest: MANIFEST,
  market: { ...MANIFEST, category },
  settings: {},
  subPlugins: [],
  resource: '',
  module: './main',
  scope: 'elements'
});
