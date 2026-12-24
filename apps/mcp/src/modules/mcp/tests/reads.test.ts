import { describe, it, expect } from 'vitest';

import { buildSpace, capturing } from './helpers';
import {
  RENDER_TYPES_URI,
  buildTypeRegistry,
  readPublicResource,
  readResource,
  resourceErrorMessage
} from '../resources';
import { apply, read, search } from '../tools';

import type { Space } from '../helpers';
import type {
  AIDefinition,
  AIElementDetail,
  AIPageSkeleton,
  AIPageStyles,
  AIPageSummary,
  AISchemaVariable,
  AIStyleVariable
} from '../types';
import type { Schema } from '@plitzi/sdk-shared';

describe('MCP reads (filesystem model)', () => {
  it('derives element types from the observed space, never invented', () => {
    const reg = buildTypeRegistry(buildSpace().schema);
    expect(Object.keys(reg.types).sort()).toEqual(['container', 'page']);
    expect(reg.types.container.slots).toEqual(['base']);
    expect(reg.types.container.subTypes).toEqual(['section']);
    expect(reg.styleVariableCategories).toEqual(['color', 'spacing', 'shadow', 'custom']);
  });

  it('enriches built-in types with curated label/description/category and source', () => {
    const reg = buildTypeRegistry(buildSpace().schema);
    expect(reg.types.container.source).toBe('builtin');
    expect(reg.types.container.label).toBe('Container');
    expect(reg.types.container.category).toBe('structure');
    expect(reg.types.container.description).toContain('layout box');
    expect(reg.types.page.source).toBe('builtin');
  });

  it('enriches plugin types from the component catalog and falls back to observed label otherwise', () => {
    const schema = {
      flat: {
        p: {
          id: 'p',
          attributes: {},
          definition: { rootId: 'p', label: 'Page', type: 'page', items: ['w', 'u'], styleSelectors: { base: '' } }
        },
        w: {
          id: 'w',
          attributes: {},
          definition: {
            rootId: 'p',
            parentId: 'p',
            label: 'Fancy Chart',
            type: 'chartWidget',
            items: [],
            styleSelectors: { base: '' }
          }
        },
        u: {
          id: 'u',
          attributes: {},
          definition: {
            rootId: 'p',
            parentId: 'p',
            label: 'Mystery',
            type: 'legacyThing',
            items: [],
            styleSelectors: { base: '' }
          }
        }
      },
      definition: { name: 'T', permanentUrl: '' },
      variables: [],
      settings: { customCss: '' },
      pages: ['p'],
      pageFolders: []
    } as unknown as Schema;
    const catalog = {
      chartWidget: {
        custom: true,
        label: 'Chart Widget',
        description: 'Renders a chart from a data source',
        category: 'plugin'
      }
    };

    const reg = buildTypeRegistry(schema, catalog);
    expect(reg.types.chartWidget.source).toBe('plugin');
    expect(reg.types.chartWidget.label).toBe('Chart Widget');
    expect(reg.types.chartWidget.description).toBe('Renders a chart from a data source');
    expect(reg.types.legacyThing.source).toBe('unknown');
    expect(reg.types.legacyThing.label).toBe('Mystery');
    expect(reg.types.legacyThing.description).toBeUndefined();
  });

  it('surfaces a type intrinsic base default style so an agent does not assume display:block', () => {
    const reg = buildTypeRegistry(buildSpace().schema, {
      text: { custom: false, attributes: ['content'], defaultStyle: { display: 'inline', 'font-size': '14px' } },
      container: { custom: false, attributes: [] }
    });
    expect(reg.types.text.defaultStyle).toEqual({ display: 'inline', 'font-size': '14px' });
    expect(reg.types.container.defaultStyle).toBeUndefined();
  });

  it('lists pages as cheap summaries without element trees', () => {
    const res = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/pages');
    const pages = res?.data as AIPageSummary[];
    expect(res?.stateVersion).toMatch(/^[a-f0-9]{12}$/);
    expect(pages[0]).toMatchObject({ ref: 'home', label: 'Home', default: true, elementCount: 1 });
    expect(pages[0]).not.toHaveProperty('tree');
  });

  it('reads one page as a skeleton tree (class refs, no props/CSS)', () => {
    const res = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/pages/home');
    const page = res?.data as AIPageSkeleton;
    expect(page.tree[0]).toMatchObject({
      ref: 'c1',
      type: 'container',
      label: 'Container',
      subType: 'section',
      childCount: 0,
      base: ['box']
    });
    expect(page.tree[0]).not.toHaveProperty('props');
  });

  it('skeleton node stateVersion equals a direct element read (so cached versions can be diffed)', () => {
    const space = buildSpace();
    const node = (
      readResource(space, { environment: 'main' }, 'plitzi://schema/main/pages/home')?.data as AIPageSkeleton
    ).tree[0];
    const el = readResource(space, { environment: 'main' }, 'plitzi://schema/main/elements/c1');
    expect(node.stateVersion).toBe(el?.stateVersion);
  });

  it('page stateVersion aggregates the tree: it changes when a descendant changes', async () => {
    const original = readResource(
      buildSpace(),
      { environment: 'main' },
      'plitzi://schema/main/pages/home'
    )?.stateVersion;
    const cap = capturing(buildSpace());
    await apply(
      { operations: [{ type: 'patchElement', pageRef: 'home', ref: 'c1', props: { subType: 'article' } }] },
      buildSpace(),
      cap.persisters
    );
    const after = readResource(cap.saved(), { environment: 'main' }, 'plitzi://schema/main/pages/home');
    const node = (after?.data as AIPageSkeleton).tree[0];
    const el = readResource(cap.saved(), { environment: 'main' }, 'plitzi://schema/main/elements/c1');
    expect(after?.stateVersion).not.toBe(original);
    expect(node.stateVersion).toBe(el?.stateVersion);
  });

  it('reads one element in full detail on demand', () => {
    const res = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/elements/c1');
    const el = res?.data as AIElementDetail;
    expect(el).toMatchObject({ ref: 'c1', type: 'container', pageRef: 'home', parentRef: 'home' });
    expect(el.subType).toBe('section');
    expect(el.style.base).toEqual(['box']);
  });

  it('lists definition refs, and reads one definition on demand', () => {
    const list = readResource(buildSpace(), { environment: 'main' }, 'plitzi://definitions/main')?.data as string[];
    expect(list).toEqual(['box']);

    const box = readResource(buildSpace(), { environment: 'main' }, 'plitzi://definitions/main/box')
      ?.data as AIDefinition;
    expect(box.desktop).toEqual({ display: 'flex' });
    expect(box.variants?.lg.desktop).toEqual({ 'font-size': '50px' });
  });

  it('reads style variables with theme values and var(--name) reference', () => {
    const res = readResource(buildSpace(), { environment: 'main' }, 'plitzi://style-variables/main');
    const colors = (res?.data as Record<string, AIStyleVariable[]>).color;
    expect(colors[0]).toEqual({
      name: 'foreground',
      reference: 'var(--foreground)',
      value: { light: '#000', dark: '#fff', default: '#000' }
    });
  });
});

describe('MCP page skeleton route params', () => {
  it('exposes route params derived from the slug', () => {
    const sk = readResource(
      (() => {
        const s = buildSpace();
        (s.schema.flat.home.attributes as Record<string, unknown>).slug = ':spaceId';

        return s;
      })(),
      { environment: 'main' },
      'plitzi://schema/main/pages/home'
    )?.data as AIPageSkeleton;
    expect(sk.routeParams).toEqual(['spaceId']);
  });

  it('is an empty list for a static page', () => {
    const sk = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/pages/home')
      ?.data as AIPageSkeleton;
    expect(sk.routeParams).toEqual([]);
  });
});

describe('MCP page styles resource (all styles a page uses in one read)', () => {
  it('collects the class definitions the page elements attach, deduplicated and with CSS', () => {
    const res = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/pages/home/styles');
    const styles = res?.data as AIPageStyles;
    expect(styles.ref).toBe('home');
    expect(styles.definitions.find(d => d.ref === 'box')?.desktop).toEqual({ display: 'flex' });
    expect(styles.definitions.every(d => d.ref !== 'page-x')).toBe(true);
  });

  it('includes the global styles affecting any element type on the page', () => {
    const space = buildSpace();
    space.style.platform.desktop.containerGlobal = {
      name: 'containerGlobal',
      type: 'element',
      componentType: 'container',
      attributes: { base: { default: { 'box-sizing': 'border-box' } } },
      cache: ''
    } as unknown as (typeof space.style.platform)['desktop'][string];
    const styles = readResource(space, { environment: 'main' }, 'plitzi://schema/main/pages/home/styles')
      ?.data as AIPageStyles;
    expect(styles.globalStyles.find(g => g.ref === 'containerGlobal')?.appliesToType).toBe('container');
  });
});

describe('MCP batch read (many uris in one call)', () => {
  it('reads several uris at once, returning data or a teachable error per uri', () => {
    const res = read(
      { uris: ['plitzi://schema/main/elements/c1', 'plitzi://schema/main/elements/does-not-exist'] },
      buildSpace(),
      { environment: 'main' }
    );
    expect(res.results[0].stateVersion).toMatch(/^[a-f0-9]{12}$/);
    expect((res.results[0].data as AIElementDetail).ref).toBe('c1');
    expect(res.results[1].data).toBeUndefined();
    expect(res.results[1].error).toBe('missing');
  });

  it('flags a malformed uri without failing the whole batch', () => {
    const res = read({ uris: ['not-a-real-uri', 'plitzi://schema/main/elements/c1'] }, buildSpace(), {
      environment: 'main'
    });
    expect(res.results[0].error).toBe('bad-value');
    expect((res.results[1].data as AIElementDetail).ref).toBe('c1');
  });
});

describe('MCP slim primer (cold-start payload)', () => {
  it('drops schema-variable subValues (kept only on the dedicated resource)', () => {
    const primer = readResource(buildSpace(), { environment: 'main' }, 'plitzi://primer/main')?.data as {
      schemaVariables: Record<string, AISchemaVariable>;
    };
    expect(primer.schemaVariables.apiUrl.value).toBe('https://api');
    expect(primer.schemaVariables.apiUrl.subValues).toBeUndefined();
    const dedicated = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema-variables/main')
      ?.data as Record<string, AISchemaVariable>;
    expect(dedicated.apiUrl.subValues).toEqual([]);
  });

  it('excludes oversized prop values (e.g. base64 blobs) from type-registry examples', () => {
    const space = buildSpace();
    space.schema.flat.c1.attributes.contentCache = 'x'.repeat(500);
    const reg = buildTypeRegistry(space.schema);
    expect(reg.types.container.props.contentCache.valueTypes).toEqual(['string']);
    expect(reg.types.container.props.contentCache.examples).toEqual([]);
  });
});

describe('MCP resolved style inlined in element detail', () => {
  it('inlines the CSS of each attached definition under resolvedStyle', () => {
    const res = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/elements/c1');
    const el = res?.data as AIElementDetail;
    expect(el.resolvedStyle?.box.desktop).toEqual({ display: 'flex' });
    expect(el.resolvedStyle?.box.variants?.lg.desktop).toEqual({ 'font-size': '50px' });
  });

  it('omits resolvedStyle when the attached class resolves to no definition', () => {
    const space = buildSpace();
    space.schema.flat.c1.definition.styleSelectors.base = 'not-a-definition';
    const el = readResource(space, { environment: 'main' }, 'plitzi://schema/main/elements/c1')
      ?.data as AIElementDetail;
    expect(el.resolvedStyle).toBeUndefined();
  });

  it('lists the global element selectors that affect the element by its type', () => {
    const space = buildSpace();
    space.style.platform.desktop.containerGlobal = {
      name: 'containerGlobal',
      type: 'element',
      componentType: 'container',
      attributes: { base: { default: { 'box-sizing': 'border-box' } } },
      cache: ''
    } as unknown as (typeof space.style.platform)['desktop'][string];
    const el = readResource(space, { environment: 'main' }, 'plitzi://schema/main/elements/c1')
      ?.data as AIElementDetail;
    expect(el.globalStyles?.[0]).toMatchObject({
      ref: 'containerGlobal',
      appliesToType: 'container',
      desktop: { 'box-sizing': 'border-box' }
    });
  });

  it('omits globalStyles when no global selector targets the element type', () => {
    const el = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/elements/c1')
      ?.data as AIElementDetail;
    expect(el.globalStyles).toBeUndefined();
  });

  it('search include:"detail" says the CSS the hits share once, and each version matches a direct element read', () => {
    const withDetail = search({ query: 'section', include: 'detail' }, buildSpace(), { environment: 'main' });
    const hit = withDetail.results.find(r => r.ref === 'c1');
    expect(withDetail.resolvedStyles?.box.desktop).toEqual({ display: 'flex' });
    expect(hit?.detail?.style.base).toEqual(['box']);
    expect(hit?.detail).not.toHaveProperty('resolvedStyle');
    const read = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/elements/c1');
    expect(hit?.stateVersion).toBe(read?.stateVersion);
  });
});

describe('MCP URI aliases under schema root', () => {
  it('resolves a definition through the plitzi://schema/{env}/definitions/{ref} alias', () => {
    const canonical = readResource(buildSpace(), { environment: 'main' }, 'plitzi://definitions/main/box');
    const alias = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/definitions/box');
    expect(alias?.data).toEqual(canonical?.data);
  });

  it('resolves the definitions listing through the alias root', () => {
    const alias = readResource(buildSpace(), { environment: 'main' }, 'plitzi://schema/main/definitions')
      ?.data as string[];
    expect(alias).toEqual(['box']);
  });

  it('reports a not-found (not malformed) alias whose ref does not resolve', () => {
    const parsed = JSON.parse(
      resourceErrorMessage({ environment: 'main' }, 'plitzi://schema/main/definitions/ghost')
    ) as {
      error: string;
    };
    expect(parsed.error).toBe('missing');
  });
});

// The agent reads the space's plan before it plans work the space cannot ship — and a deployment that
// sells no plans (self-hosted) says nothing of one.
describe('MCP primer: the space’s plan', () => {
  it('names the plan and, by the plan that includes them, what it does not', () => {
    const entitlements = {
      tierLabel: 'Free',
      snapshotsKept: 0,
      analyticsDays: 7,
      journeysPerSpace: 1,
      serverRunsPerMonth: 10,
      storageBytes: 0,
      moreStorage: { requires: 'Site', allows: 1, upgradeUrl: 'u' },
      capabilities: {
        customDomain: { included: false, label: 'A custom domain', requires: 'Site', upgradeUrl: 'u' },
        functions: { included: false, label: 'Running space functions', requires: 'App', upgradeUrl: 'u' },
        runtime: { included: false, label: 'A runtime', requires: 'App+', upgradeUrl: 'u' }
      }
    };
    const primer = readResource({ ...buildSpace(), entitlements }, { environment: 'main' }, 'plitzi://primer/main')
      ?.data as {
      plan?: unknown;
    };

    expect(primer.plan).toEqual({
      name: 'Free',
      notIncluded: { Site: ['customDomain', 'dataFiles'], App: ['functions'], 'App+': ['runtime'] },
      // Left out by the plan, never by the server: an agent took the list for tools it did not have.
      notIncludedMeans: expect.stringContaining('on this server all the same') as string,
      journeysPerSpace: 1,
      journeysPlayedOnTheServerAMonth: 10
    });
    expect(
      (readResource(buildSpace(), { environment: 'main' }, 'plitzi://primer/main')?.data as { plan?: unknown }).plan
    ).toBeUndefined();
  });
});

describe('the space’s own tests in the primer', () => {
  it('names each element check and journey by id and title — and says nothing for a space that keeps none', () => {
    const space = buildSpace();
    const tested: Space = {
      ...space,
      schema: {
        ...space.schema,
        tests: {
          unit: [{ id: 'badge', title: 'The badge waits', element: 'b', expect: [{ kind: 'visible', value: false }] }],
          e2e: [{ id: 'orders', title: 'A visitor orders', page: '/', steps: [{ kind: 'click', element: 'b' }] }]
        }
      }
    };

    expect(
      (readResource(tested, { environment: 'main' }, 'plitzi://primer/main')?.data as { tests?: unknown }).tests
    ).toEqual({
      elementChecks: [{ id: 'badge', title: 'The badge waits', element: 'b' }],
      journeys: [{ id: 'orders', title: 'A visitor orders', page: '/' }],
      read: "plitzi_test { action: 'list' }"
    });
    expect(
      (readResource(space, { environment: 'main' }, 'plitzi://primer/main')?.data as { tests?: unknown }).tests
    ).toBeUndefined();
  });
});

describe('MCP primer bootstrap (R4)', () => {
  it('bundles the quickstart, the summaries and the names of what there is in one read', () => {
    const res = readResource(buildSpace(), { environment: 'main' }, 'plitzi://primer/main');
    const primer = res?.data as {
      guide: string;
      types: { used: Record<string, number>; one: string };
      pages: AIPageSummary[];
      definitions: string[];
    };
    expect(primer.guide).toContain('quickstart');
    expect(primer.guide).toContain('plitzi://guide');
    expect(primer.types).toMatchObject({ used: { container: 1, page: 1 }, one: 'plitzi://types/{type}' });
    expect(primer.pages[0].ref).toBe('home');
    expect(primer.definitions).toContain('box');
    expect(primer.pages[0]).not.toHaveProperty('tree');
  });
});

// What the primer only names, an agent looks up before it writes it: a name with no read behind it is a dead end.
describe('MCP primer: what it names is one read away', () => {
  const at = (uri: string) => readResource(buildSpace(), { environment: 'main' }, uri)?.data;
  const nameOf = (called: string): string => called.slice(0, called.indexOf('('));
  const primer = () =>
    at('plitzi://primer/main') as {
      types: { used: Record<string, number>; available: Record<string, string[]>; one: string; read: string };
      interactions: {
        steps: { globalCallback: Record<string, string[]>; callback: string[]; utility: string[] };
        one: string;
        read: string;
      };
      dataSources: { transformers: string[]; one: string; read: string };
    };

  it('names every step with its params, and each is explained alone', () => {
    const { steps, one, read } = primer().interactions;
    const named = [...Object.values(steps.globalCallback).flat(), ...steps.callback, ...steps.utility];

    expect(steps.globalCallback.space).toContainEqual(expect.stringMatching(/^addNotification\(content, placement/u));
    expect(steps.globalCallback.state).toContainEqual(expect.stringMatching(/^setState\(key, type, value/u));
    expect(at(read)).toHaveProperty('globalCallbacks');
    for (const called of named) {
      const uri = one.replace('{step}', nameOf(called));
      expect(at(uri), uri).toHaveProperty('explanations');
    }
  });

  it('names every transformer, and each is explained alone', () => {
    const { transformers, one } = primer().dataSources;

    expect(transformers.length).toBeGreaterThan(0);
    for (const called of transformers) {
      expect(at(one.replace('{transformer}', nameOf(called)))).toHaveProperty('explanations');
    }
  });

  it('says what there is to ask for when a name or a topic is none', () => {
    const { results } = read({ uris: ['plitzi://explain/nothing', 'plitzi://guide/nothing'] }, buildSpace(), {
      environment: 'main'
    });

    expect(results.map(({ error }) => error)).toEqual(['missing', 'missing']);
    expect(results[0].hint).toContain('plitzi://explain/steps');
    expect(results[1].hint).toContain('interactions');
  });

  it('counts the types a page uses, lists the rest by what they are for, and opens one alone', () => {
    const catalog = { statCard: { custom: true, description: 'A number' }, video: { category: 'media' } };
    const space = { ...buildSpace(), catalog } as unknown as Space;
    const { types } = readResource(space, { environment: 'main' }, 'plitzi://primer/main')?.data as {
      types: Record<string, unknown>;
    };

    expect(types).toMatchObject({
      used: { container: 1, page: 1 },
      plugins: { statCard: 'A number' },
      available: { media: ['video'] }
    });
    expect(readResource(space, { environment: 'main' }, 'plitzi://types/statCard')?.data).toMatchObject({
      source: 'plugin'
    });
    expect(readResource(space, { environment: 'main' }, 'plitzi://types/nothing')).toBeNull();
  });
});

describe('MCP primer stays readable on a large space', () => {
  // A space grows the primer's summaries with it — pages with pages, definitions with style classes, interactions
  // with flows — and their sum does not converge. Past the budget the tail becomes pointers to the resources that
  // already serve those sections whole, so the read that STARTS the work stays a read an agent can finish.
  const bigSpace = (): Space => {
    const space = buildSpace();
    for (let i = 0; i < 3_000; i += 1) {
      space.style.platform.desktop[`filler-${i}`] = {
        name: `filler-${i}`,
        type: 'class',
        attributes: { base: { default: { display: 'flex' } } },
        cache: ''
      } as never;
    }

    return space;
  };

  it('keeps the sections an agent cannot start without, and elides the tail', () => {
    const primer = readResource(bigSpace(), { environment: 'main' }, 'plitzi://primer/main')?.data as Record<
      string,
      unknown
    > & {
      elided: { sections: string[] };
    };

    expect(primer.pages).toBeInstanceOf(Array);
    expect(primer.types).toHaveProperty('used');
    expect(primer.elided.sections).toContain('definitions');
    expect(primer.definitions).toMatchObject({ elided: true, read: 'plitzi://definitions/main' });
  });

  it('bounds what one cold-start read costs', () => {
    const inflated = JSON.stringify(readResource(bigSpace(), { environment: 'main' }, 'plitzi://primer/main')).length;
    const modest = JSON.stringify(readResource(buildSpace(), { environment: 'main' }, 'plitzi://primer/main')).length;

    // 3 000 extra style classes must not show up as 3 000 classes' worth of primer.
    expect(inflated).toBeLessThan(modest + 2_000);
  });

  it('points every elided section at a resource that serves the same projection', () => {
    const space = bigSpace();
    const primer = readResource(space, { environment: 'main' }, 'plitzi://primer/main')?.data as Record<
      string,
      { elided?: true; bytes: number; read: string }
    > & { elided: { sections: string[] } };

    expect(primer.elided.sections.length).toBeGreaterThan(0);
    for (const key of primer.elided.sections) {
      const stub = primer[key];
      const resolved = readResource(space, { environment: 'main' }, stub.read);
      expect(resolved, `${stub.read} does not resolve`).not.toBeNull();
      // Same bytes, so the pointer stands in for the section rather than for something adjacent to it.
      expect(JSON.stringify(resolved?.data).length).toBe(stub.bytes);
    }
  });

  it('leaves a modest space unelided', () => {
    const primer = readResource(buildSpace(), { environment: 'main' }, 'plitzi://primer/main')?.data as Record<
      string,
      unknown
    >;

    expect(primer).not.toHaveProperty('elided');
    expect(primer.definitions).toContain('box');
  });
});

describe('MCP resource error messages (I2)', () => {
  it('teaches valid templates for a malformed URI shape', () => {
    const msg = resourceErrorMessage({ environment: 'main' }, 'plitzi://schema/main/element/home/c1');
    const parsed = JSON.parse(msg) as { error: string; validTemplates: string[] };
    expect(parsed.error).toBe('bad-value');
    expect(parsed.validTemplates).toContain('plitzi://schema/main/elements/{ref}');
  });

  it('flags a well-formed URI whose ref does not resolve as not-found', () => {
    const parsed = JSON.parse(resourceErrorMessage({ environment: 'main' }, 'plitzi://schema/main/elements/ghost')) as {
      error: string;
    };
    expect(parsed.error).toBe('missing');
  });
});

// The widget catalog is an allowlist by category, and 'advanced' is not in it — so the ONE advanced type a widget
// is meant to reach for has to be listed on purpose, or an agent reading the catalog concludes it cannot draw.
describe('render element types (the widget catalog)', () => {
  const catalog = (): { types: Record<string, { description?: string }> } =>
    (
      readPublicResource({ environment: 'main' }, RENDER_TYPES_URI) as {
        data: { types: Record<string, { description?: string }> };
      }
    ).data;

  it('offers blockHtml, the only route a widget has to an inline svg', () => {
    expect(catalog().types.blockHtml.description).toContain('<svg>');
  });

  it('keeps the rest of the escape hatches out, since a widget cannot run their code', () => {
    const types = Object.keys(catalog().types);

    expect(types).not.toContain('blockJsx');
    expect(types).not.toContain('custom');
    expect(types).not.toContain('reference');
  });
});
