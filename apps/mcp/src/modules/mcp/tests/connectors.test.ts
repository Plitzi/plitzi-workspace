import { describe, expect, it } from 'vitest';

import { strapiConnector } from './connectorFixture';
import { buildSpace, capturing, checkBatch } from './helpers';
import { readResource } from '../resources';
import { apply } from '../tools';
import { documentOperation, operation } from '../tools/operations';

import type { Space } from '../helpers';
import type { Operation } from '../tools';
import type { AIElementDetail } from '../types';

const withConnector = (): Space => {
  const space = buildSpace();
  space.connectors = [
    {
      id: 'strapi-blog',
      name: 'Blog CMS',
      manifest: {
        id: 'strapi-blog',
        baseUrl: 'https://cms.example.com',
        endpoints: { read: { list: { path: '/api/{{resource}}' }, detail: { path: '/api/{{resource}}/{{id}}' } } },
        operators: { eq: 'filters[{{field}}][$eq]={{value}}' }
      }
    }
  ];

  return space;
};

/** A provider element as an agent would author one, so each test varies only the half it is about. */
const provider = (props: Record<string, unknown>, runtime?: 'server' | 'client' | 'shared'): Operation => ({
  type: 'upsertElement',
  pageRef: 'home',
  element: { ref: 'posts-api', type: 'apiContainer', ...(runtime ? { runtime } : {}), props }
});

describe('MCP connectors', () => {
  it('creates a connector and persists it as its own row, without touching the schemas', async () => {
    const space = buildSpace();
    const { persisters, saved } = capturing(space);
    const result = await apply({ operations: [strapiConnector] }, space, persisters);

    expect(result.applied).toBe(true);
    expect(result.persisted).toBe(true);
    expect(result.summary.created).toBe(1);
    expect(saved().connectors.map(entry => entry.id)).toEqual(['strapi-blog']);
    // The manifest's id is stamped from the ref, never taken from the document.
    expect(saved().connectors[0].manifest.id).toBe('strapi-blog');
    expect(saved().connectors[0].manifest.media).toEqual({ baseUrl: 'https://cms.example.com' });
  });

  it('reports unsaved when the deployment wires no connector persister', async () => {
    const space = buildSpace();
    const result = await apply({ operations: [strapiConnector] }, space, {});

    expect(result.applied).toBe(true);
    expect(result.persisted).toBe(false);
  });

  it('saves a manifest with no credential, warning that requests go unauthenticated', () => {
    const result = checkBatch({ operations: [strapiConnector] }, buildSpace());

    // The agent never holds a secret: the manifest must be storable before the space owner attaches one.
    expect(result.valid).toBe(true);
    expect(result.warnings.join(' ')).toContain('unauthenticated');
  });

  it('rejects a manifest the engine could not execute', () => {
    const broken = { ...strapiConnector, baseUrl: 'cms.example.com' } as Operation;
    const result = checkBatch({ operations: [broken] }, buildSpace());

    expect(result.valid).toBe(false);
    expect(result.errors[0].path).toBe('operations[0].baseUrl');
  });

  it('rejects an operator template that renders no key=value pair', () => {
    const broken = {
      ...strapiConnector,
      connection: { ...strapiConnector.connection, operators: { eq: 'filters[{{field}}]' } }
    } as Operation;

    expect(checkBatch({ operations: [broken] }, buildSpace()).valid).toBe(false);
  });

  it('merges endpoints by name on patch and removes one set to null', async () => {
    const space = withConnector();
    const { persisters, saved } = capturing(space);
    const result = await apply(
      {
        operations: [
          {
            type: 'patchConnector',
            ref: 'strapi-blog',
            endpoints: {
              read: { search: { path: '/api/{{resource}}/search', method: 'POST' }, detail: null }
            }
          }
        ]
      },
      space,
      persisters
    );

    expect(result.applied).toBe(true);
    const manifest = saved().connectors[0].manifest;
    expect(Object.keys(manifest.endpoints.read).sort()).toEqual(['list', 'search']);
    // Untouched connection settings survive the patch.
    expect(manifest.operators).toEqual({ eq: 'filters[{{field}}][$eq]={{value}}' });
  });

  it('chooses the fields a page receives, and sends every one again with null', async () => {
    const space = withConnector();
    const { persisters, saved } = capturing(space);
    const patch = (fields: { title: 'text' } | null) =>
      apply(
        { operations: [{ type: 'patchConnector', ref: 'strapi-blog', connection: { fields } }] },
        { ...space, connectors: saved().connectors },
        persisters
      );

    expect((await patch({ title: 'text' })).applied).toBe(true);
    expect(saved().connectors[0].manifest.fields).toEqual({ title: 'text' });

    expect((await patch(null)).applied).toBe(true);
    expect(saved().connectors[0].manifest).not.toHaveProperty('fields');
  });

  it('refuses to patch away the last read endpoint', async () => {
    const space = withConnector();
    const result = await apply(
      {
        operations: [{ type: 'patchConnector', ref: 'strapi-blog', endpoints: { read: { list: null, detail: null } } }]
      },
      space,
      capturing(space).persisters
    );

    expect(result.applied).toBe(false);
    expect(result.errors?.[0].message).toContain('no read endpoint');
  });

  it('deletes a connector row', async () => {
    const space = withConnector();
    const { persisters, saved } = capturing(space);
    const result = await apply({ operations: [{ type: 'deleteConnector', ref: 'strapi-blog' }] }, space, persisters);

    expect(result.applied).toBe(true);
    expect(result.summary.deleted).toBe(1);
    expect(saved().connectors).toEqual([]);
  });

  it('lists connectors with the endpoints and operators an element may address', () => {
    const listing = readResource(withConnector(), { environment: 'main' }, 'plitzi://connectors/main')?.data as {
      connectors: { ref: string; read: string[]; operators: string[] }[];
    };

    expect(listing.connectors[0].ref).toBe('strapi-blog');
    expect(listing.connectors[0].read.sort()).toEqual(['detail', 'list']);
    expect(listing.connectors[0].operators).toEqual(['eq']);
  });

  it('opens one connector manifest in full, and reports a ref that does not resolve', () => {
    const one = readResource(withConnector(), { environment: 'main' }, 'plitzi://connectors/main/strapi-blog')
      ?.data as {
      manifest: { baseUrl: string };
    };

    expect(one.manifest.baseUrl).toBe('https://cms.example.com');
    expect(readResource(withConnector(), { environment: 'main' }, 'plitzi://connectors/main/nope')).toBeNull();
  });

  it('serves working presets and the token vocabulary, without the blank form', () => {
    const presets = readResource(buildSpace(), { environment: 'main' }, 'plitzi://connector-presets')?.data as {
      presets: { id: string }[];
      tokens: { value: string }[];
    };

    expect(presets.presets.map(preset => preset.id)).toContain('strapi');
    expect(presets.presets.map(preset => preset.id)).not.toContain('blank');
    expect(presets.tokens.map(token => token.value)).toContain('credential.');
  });
});

describe('MCP provider elements (the connector half that lives in the schema)', () => {
  it('stores runtime on create and reports it back on an element read', async () => {
    const space = withConnector();
    const { persisters, saved } = capturing(space);
    const result = await apply(
      { operations: [provider({ connector: 'strapi-blog', resource: 'articles' }, 'server')] },
      space,
      persisters
    );

    expect(result.applied).toBe(true);
    // apply mutates a draft and hands the result to the persisters, so the saved state is what to read back.
    const detail = readResource(saved(), { environment: 'main' }, 'plitzi://schema/main/elements/posts-api')
      ?.data as AIElementDetail;
    expect(detail.runtime).toBe('server');
  });

  // The commonest way to author a dead page: the connector props are right and the element still renders in the
  // browser, which ignores them.
  it('refuses a provider that names a connector but is asked from the browser', () => {
    const result = checkBatch(
      { operations: [provider({ connector: 'strapi-blog', resource: 'articles' })] },
      withConnector()
    );

    expect(result.valid).toBe(false);
    expect(JSON.stringify(result.errors)).toContain('server-source-in-browser');
  });

  it('warns when a server provider names a connector the space does not have', () => {
    const result = checkBatch(
      { operations: [provider({ connector: 'ghost', resource: 'articles' }, 'server')] },
      withConnector()
    );

    expect(result.warnings.join(' ')).toContain('not configured in this space');
  });

  it('warns of a server provider with nothing to ask, never of one that asks an action or a data file', () => {
    const warningsOf = (props: Record<string, unknown>) =>
      checkBatch({ operations: [provider(props, 'server')] }, withConnector()).warnings.join(' ');

    expect(warningsOf({ mockData: '{}' })).toContain('names nothing to ask');
    expect(warningsOf({ query: '/data/articles.json' })).not.toContain('names nothing to ask');
    expect(warningsOf({ action: 'articles' })).not.toContain('names nothing to ask');
  });

  it('accepts a provider wired to a connector created earlier in the same batch', () => {
    const result = checkBatch(
      { operations: [strapiConnector, provider({ connector: 'strapi-blog', resource: 'articles' }, 'server')] },
      buildSpace()
    );

    expect(result.valid).toBe(true);
    expect(result.warnings.join(' ')).not.toContain('not configured');
  });

  it('rejects a read endpoint the connector does not declare', () => {
    const result = checkBatch(
      { operations: [provider({ connector: 'strapi-blog', resource: 'articles', endpoint: 'feed' }, 'server')] },
      withConnector()
    );

    expect(result.valid).toBe(false);
    expect(result.errors[0].validValues).toEqual(['list', 'detail']);
  });

  // A filter naming an undeclared operator is DROPPED by the engine: the query runs unfiltered and a detail page
  // renders an arbitrary record, so it fails the batch rather than warning.
  it('rejects a filter whose operator the connector does not declare', () => {
    const result = checkBatch(
      {
        operations: [
          provider(
            {
              connector: 'strapi-blog',
              resource: 'articles',
              filters: [{ field: 'slug', operator: 'startsWith', value: '{{routeParams.slug}}' }]
            },
            'server'
          )
        ]
      },
      withConnector()
    );

    expect(result.valid).toBe(false);
    expect(result.errors[0].message).toContain('startsWith');
  });

  it('checks the MERGED element when a patch only flips runtime', async () => {
    const space = withConnector();
    const { persisters, saved } = capturing(space);
    await apply({ operations: [provider({ connector: 'strapi-blog', resource: 'articles' })] }, space, persisters);

    const wired = checkBatch(
      { operations: [{ type: 'patchElement', pageRef: 'home', ref: 'posts-api', runtime: 'server' }] },
      saved()
    );

    expect(wired.warnings.join(' ')).not.toContain('not server-rendered');
  });
});

describe('MCP connector op vocabulary', () => {
  // plitzi_render authors an offline widget — no space, no server, nothing to persist a connector row to — so
  // offering the op there would advertise a write that silently goes nowhere (and carry the manifest schemas into
  // every listing for nothing).
  it('is offered by plitzi_apply but not by the offline render tool', () => {
    expect(operation.safeParse(strapiConnector).success).toBe(true);
    expect(documentOperation.safeParse(strapiConnector).success).toBe(false);
    // The document ops themselves are unchanged in both.
    const element = provider({ connector: 'strapi-blog', resource: 'articles' }, 'server');
    expect(documentOperation.safeParse(element).success).toBe(true);
  });
});

describe('MCP connector deletion', () => {
  it('names the elements a deletion would leave without data', async () => {
    const space = withConnector();
    const { persisters, saved } = capturing(space);
    await apply(
      { operations: [provider({ connector: 'strapi-blog', resource: 'articles' }, 'server')] },
      space,
      persisters
    );

    const result = checkBatch({ operations: [{ type: 'deleteConnector', ref: 'strapi-blog' }] }, saved());

    expect(result.valid).toBe(true);
    expect(result.warnings.join(' ')).toContain('posts-api');
  });

  it('says nothing when no element uses it', () => {
    const result = checkBatch({ operations: [{ type: 'deleteConnector', ref: 'strapi-blog' }] }, withConnector());

    expect(result.warnings).toEqual([]);
  });
});
