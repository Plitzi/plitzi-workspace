import { draftBatch } from '../tools/shared/draftBatch';

import type { Space } from '../helpers';
import type { Operation } from '../tools';
import type { Persisters, ValidationResult } from '../types';
import type { AuthoringAdapter } from '@plitzi/sdk-kernel/types';
import type { OpenBranch } from '@plitzi/sdk-shared/branches';

const buildSpace = (): Space => {
  const schema = {
    flat: {
      home: {
        id: 'home',
        attributes: { slug: '', name: 'Home', default: true },
        definition: { rootId: 'home', label: 'Page', type: 'page', items: ['c1'], styleSelectors: { base: 'page-x' } }
      },
      c1: {
        id: 'c1',
        attributes: { subType: 'section' },
        definition: {
          rootId: 'home',
          parentId: 'home',
          label: 'Container',
          type: 'container',
          items: [],
          styleSelectors: { base: 'box' }
        }
      }
    },
    definition: { name: 'Test', permanentUrl: '' },
    variables: [{ name: 'apiUrl', category: 'general', type: 'text', value: 'https://api', subValues: [] }],
    settings: { customCss: '' },
    pages: ['home'],
    pageFolders: [],
    components: {}
  };

  const style = {
    platform: {
      desktop: {
        box: {
          name: 'box',
          type: 'class',
          attributes: {
            base: { default: { display: 'flex' }, variants: { lg: { default: { 'font-size': '50px' } } } }
          },
          cache: ''
        }
      },
      tablet: {},
      mobile: {}
    },
    theme: { default: 'system', schemes: ['light', 'dark'] },
    variables: { color: { foreground: { light: '#000', dark: '#fff', default: '#000' } } },
    cache: ''
  } as unknown as Space['style'];

  return { schema, style, connectors: [], actions: [] } as Space;
};

const capturing = (space: Space): { persisters: Persisters; saved: () => Space } => {
  const state: Space = { schema: space.schema, style: space.style, connectors: space.connectors, actions: [] };

  return {
    persisters: {
      schema: schema => {
        state.schema = schema;

        return Promise.resolve();
      },
      tests: schema => {
        state.schema = schema;

        return Promise.resolve();
      },
      style: style => {
        state.style = style;

        return Promise.resolve();
      },
      // Connectors persist a row at a time, so the capture mirrors that rather than replacing a document: what a
      // test asserts on is which rows were written, not that a whole store was handed over.
      saveConnector: entry => {
        state.connectors = [...state.connectors.filter(item => item.id !== entry.id), entry];

        return Promise.resolve();
      },
      deleteConnector: id => {
        state.connectors = state.connectors.filter(item => item.id !== id);

        return Promise.resolve();
      }
    },
    saved: () => state
  };
};

const spaceWithRoute = (): Space => {
  const space = buildSpace();
  (space.schema.flat.home.attributes as Record<string, unknown>).slug = ':spaceId';

  return space;
};

const varOp = (pageRef: string, type: string, value: string): Operation => ({
  type: 'upsertElement',
  pageRef,
  element: { ref: 'x', type, props: { content: value } }
});

const scopeSpace = (): Space => ({
  schema: {
    flat: {
      home: {
        id: 'home',
        attributes: { slug: '', name: 'Home', default: true },
        definition: {
          rootId: 'home',
          label: 'Page',
          type: 'page',
          items: ['products', 'out-text'],
          styleSelectors: { base: 'p' }
        }
      },
      products: {
        id: 'products',
        attributes: {},
        definition: {
          rootId: 'home',
          parentId: 'home',
          label: 'Api',
          type: 'apiContainer',
          items: ['inner-text'],
          styleSelectors: { base: 'a' }
        }
      },
      'inner-text': {
        id: 'inner-text',
        attributes: { content: '' },
        definition: {
          rootId: 'home',
          parentId: 'products',
          label: 'Inner',
          type: 'text',
          items: [],
          styleSelectors: { base: 't' }
        }
      },
      'out-text': {
        id: 'out-text',
        attributes: { content: '' },
        definition: {
          rootId: 'home',
          parentId: 'home',
          label: 'Out',
          type: 'text',
          items: [],
          styleSelectors: { base: 't' }
        }
      }
    },
    definition: { name: 'T', permanentUrl: '' },
    variables: [],
    settings: { customCss: '' },
    pages: ['home'],
    pageFolders: [],
    components: {}
  },
  style: {
    platform: { desktop: {}, tablet: {}, mobile: {} },
    theme: { default: 'system', schemes: ['light'] },
    variables: {},
    cache: ''
  } as unknown as Space['style'],
  connectors: [],
  actions: []
});

const malformedSpace = (): Space => ({
  schema: {
    flat: {
      home: {
        id: 'home',
        attributes: { slug: '', name: 'Home', default: true },
        definition: { rootId: 'home', label: 'Page', type: 'page', items: ['x'], styleSelectors: { base: 'p' } }
      },
      x: {
        id: 'x',
        attributes: {},
        definition: {
          rootId: 'home',
          parentId: 'home',
          label: 'Api',
          type: 'apiContainer',
          items: ['txt'],
          styleSelectors: { base: '' }
        }
      },
      txt: {
        id: 'txt',
        attributes: { content: '' },
        definition: {
          rootId: 'home',
          parentId: 'x',
          label: 'Text',
          type: 'text',
          items: [],
          styleSelectors: { base: 't' },
          bindings: {
            attributes: [
              {
                id: 'b1',
                to: 'content',
                source: 'apiContainer_x.data.name',
                transformers: [{ action: 'template', params: { template: '{{value}}' } }]
              }
            ]
          }
        }
      }
    },
    definition: { name: 'T', permanentUrl: '' },
    variables: [],
    settings: { customCss: '' },
    pages: ['home'],
    pageFolders: [],
    components: {}
  },
  style: {
    platform: { desktop: {}, tablet: {}, mobile: {} },
    theme: { default: 'system', schemes: ['light'] },
    variables: {},
    cache: ''
  } as unknown as Space['style'],
  connectors: [],
  actions: []
});

/**
 * What `plitzi_apply`'s dryRun answers of a batch, as one result to assert on: the same `draftBatch` it runs before
 * anything is saved, so a refusal here is the one an agent meets.
 */
const checkBatch = (input: { operations: Operation[] }, space: Space): ValidationResult => {
  const result = draftBatch(space, { environment: 'main' }, input.operations);
  if (!result.ok) {
    return { valid: false, errors: result.errors, warnings: result.warnings };
  }

  return {
    valid: true,
    errors: [],
    warnings: result.warnings,
    ...(result.suggestions.length > 0 ? { suggestions: result.suggestions } : {})
  };
};

export { buildSpace, capturing, checkBatch, spaceWithRoute, varOp, scopeSpace, malformedSpace };

/**
 * A host's branches as a test needs them: these open, to check an agent's `branch` against — and every other branch
 * action a test does not play refused, as a deployment that never answers them.
 */
export const openBranchesOnly = (open: OpenBranch[]): NonNullable<AuthoringAdapter['branches']> => {
  const refused = () => Promise.resolve({ done: false as const, reason: 'Not played in this test' });

  return {
    open: () => Promise.resolve(open),
    list: () => Promise.resolve([]),
    compare: refused,
    create: refused,
    update: refused,
    merge: refused,
    remove: refused
  };
};
