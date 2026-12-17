import { describe, it, expect } from 'vitest';

import { createMemoryDraftStore, PluginManager } from '@plitzi/sdk-server/ssr';

import { buildSpace } from './helpers';
import { createPreview } from '../../../preview/createPreview';
import { tools } from '../tools';

import type { Persisters, SearchResponse } from '../tools';

describe('MCP tool registry (defineTool descriptors)', () => {
  const ctx = () => ({ space: buildSpace(), env: { environment: 'main' } as const, persisters: {} as Persisters });

  it('registers every tool with name, modes metadata and an execute', () => {
    expect(tools.map(t => t.name).sort()).toEqual([
      'plitzi_activity',
      'plitzi_add_page',
      'plitzi_apply',
      'plitzi_bind_attribute',
      'plitzi_branches',
      'plitzi_comment',
      'plitzi_comments',
      'plitzi_decisions',
      'plitzi_deliveries',
      'plitzi_describe_operation',
      'plitzi_look',
      'plitzi_maintenance',
      'plitzi_place_component',
      'plitzi_publish',
      'plitzi_read',
      'plitzi_releases',
      'plitzi_render',
      'plitzi_reviews',
      'plitzi_rollback',
      'plitzi_search',
      'plitzi_set_attributes',
      'plitzi_set_classes',
      'plitzi_sketch',
      'plitzi_sketches',
      'plitzi_spaces',
      'plitzi_test',
      'plitzi_try_function'
    ]);
    expect(tools.every(t => typeof t.execute === 'function')).toBe(true);
    expect(tools.find(t => t.name === 'plitzi_apply')?.access).toBe('write');
    expect(tools.find(t => t.name === 'plitzi_search')?.access).toBe('read');
  });

  it('execute validates raw args against the shape, then runs the typed tool', () => {
    const searchTool = tools.find(t => t.name === 'plitzi_search');
    const result = searchTool?.execute({ query: 'section' }, ctx()) as SearchResponse;
    expect(result.results.some(r => r.ref === 'c1')).toBe(true);
  });

  it('execute rejects args that do not match the shape', () => {
    const readTool = tools.find(t => t.name === 'plitzi_read');
    expect(() => readTool?.execute({}, ctx())).toThrow();
  });
});

describe('MCP draft store (preview tokens)', () => {
  it('returns the stashed draft exactly once, then nothing', () => {
    const store = createMemoryDraftStore();
    const data = { schema: buildSpace().schema, style: buildSpace().style };
    void store.put('tok', data, { ttlMs: 60000, spaceId: 1 });
    expect(store.take('tok')).toMatchObject({ data, reusable: false });
    expect(store.take('tok')).toBeUndefined();
  });

  /** The capture path and the iterate path share one store; only the read differs. */
  it('keeps a reusable draft for as long as its session lasts', () => {
    const store = createMemoryDraftStore();
    const data = { schema: buildSpace().schema, style: buildSpace().style };
    void store.put('tok', data, { ttlMs: 60000, reusable: true, spaceId: 1 });
    expect(store.take('tok')).toMatchObject({ data, reusable: true });
    expect(store.take('tok')).toMatchObject({ data, reusable: true });
  });

  it('drops an expired token', () => {
    const store = createMemoryDraftStore();
    void store.put('tok', { schema: buildSpace().schema, style: buildSpace().style }, { ttlMs: -1, spaceId: 1 });
    expect(store.take('tok')).toBeUndefined();
  });
});

describe('MCP createPreview (draft build, pre-render error paths)', () => {
  const configWith = (offline: unknown) =>
    ({ adapters: { space: { document: () => Promise.resolve(offline) } } }) as unknown as Parameters<
      typeof createPreview
    >[1];
  const unusedRender = (() => '') as unknown as Parameters<typeof createPreview>[2];
  // A page that loads no plugins: these paths are refused before any plugin is asked for.
  const unusedPlugins = new PluginManager({});

  it('refuses with missing when the space has no offline data', async () => {
    const res = await createPreview({ spaceId: 1 }, configWith(undefined), unusedRender, unusedPlugins);
    expect(res.ok).toBe(false);
    expect(res).toMatchObject({ error: 'missing' });
  });

  it('rejects unapplicable operations with teachable errors, before any render', async () => {
    const offline = { schema: buildSpace().schema, style: buildSpace().style };
    const res = await createPreview(
      {
        spaceId: 1,
        operations: [{ type: 'upsertElement', pageRef: 'no-such-page', element: { ref: 'x', type: 'button' } }]
      },
      configWith(offline),
      unusedRender,
      unusedPlugins
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error).toBe('bad-value');
      expect(res.errors?.length).toBeGreaterThan(0);
    }
  });

  // A render's document carries its part of the style alone (no `platform`): operations are applied to the whole.
  it('applies operations to the document as an edit reads it, when the host gives one', async () => {
    const whole = { schema: buildSpace().schema, style: buildSpace().style };
    const { platform: _never, ...renderPart } = whole.style;
    const asked: string[] = [];
    const config = {
      adapters: {
        space: {
          document: () => {
            asked.push('document');

            return Promise.resolve({ ...whole, style: renderPart });
          },
          editableDocument: () => {
            asked.push('editable');

            return Promise.resolve(whole);
          }
        }
      }
    } as unknown as Parameters<typeof createPreview>[1]; // The space adapter alone: what the draft is read through.

    const res = await createPreview(
      {
        spaceId: 1,
        operations: [{ type: 'upsertElement', pageRef: 'no-such-page', element: { ref: 'x', type: 'button' } }]
      },
      config,
      unusedRender,
      unusedPlugins
    );

    expect(asked).toEqual(['editable']);
    expect(res).toMatchObject({ ok: false, error: 'bad-value' });
  });

  // A look at "dashboard" on a space without one rendered its home — "/" — and answered it as the page asked for.
  it('refuses a page the space does not have, naming the nearest, before any render', async () => {
    const offline = { schema: buildSpace().schema, style: buildSpace().style };
    const res = await createPreview({ spaceId: 1, pageRef: 'hom' }, configWith(offline), unusedRender, unusedPlugins);

    expect(res).toEqual({ ok: false, error: 'missing', message: 'The space has no page "hom" — did you mean "home"?' });
  });

  // A look at the maintenance page drew the home: it has no address of its own, and "/" was taken for it.
  describe('a page drawn in another’s place', () => {
    const withPage = (id: string, attributes: Record<string, unknown>) => {
      const space = buildSpace();
      space.schema.flat[id] = {
        id,
        attributes: { name: id, ...attributes },
        definition: { rootId: id, label: 'Page', type: 'page', items: [], styleSelectors: { base: '' } }
      };
      space.schema.pages = [...space.schema.pages, id];

      return { schema: space.schema, style: space.style };
    };
    const previewOf = (id: string, attributes: Record<string, unknown>) =>
      createPreview(
        { spaceId: 1, pageRef: id, includeHtml: false },
        configWith(withPage(id, attributes)),
        unusedRender,
        unusedPlugins
      );

    it('opens the maintenance page where its copy is kept, with no maintenance begun', async () => {
      expect(await previewOf('down', { pageType: 'maintenance' })).toMatchObject({
        ok: true,
        pagePath: '/_plitzi/maintenance'
      });
    });

    it('opens the unavailable page kept for a server away at its copy, and says why one for a provider alone has none', async () => {
      expect(await previewOf('away', { pageType: 'unavailable', unavailableWhen: ['serverDown'] })).toMatchObject({
        ok: true,
        pagePath: '/_plitzi/unavailable'
      });
      expect(await previewOf('away', { pageType: 'unavailable', unavailableWhen: ['providerFailed'] })).toMatchObject({
        ok: false,
        error: 'missing',
        message: expect.stringContaining('add serverDown to its unavailableWhen') as unknown
      });
    });
  });

  // A space's record page — `/spaces/:spaceId`, for signed-in visitors — was opened at `/:spaceId`: its folder left
  // out, its parameter not filled, every look the space's 404 and its hint blaming the browser.
  describe('a page in a folder, at a path with a parameter, for signed-in visitors', () => {
    const withRecordPage = () => {
      const space = buildSpace();
      space.schema.flat.record = {
        id: 'record',
        attributes: { slug: ':spaceId', name: 'Record', folder: 'spaces', accessLevel: 'authenticated' },
        definition: { rootId: 'record', label: 'Page', type: 'page', items: [], styleSelectors: { base: '' } }
      };
      space.schema.pages = [...space.schema.pages, 'record'];
      space.schema.pageFolders = [{ id: 'spaces', name: 'Spaces', slug: 'spaces' }];

      return { schema: space.schema, style: space.style };
    };
    const previewOf = (body: Parameters<typeof createPreview>[0]) =>
      createPreview(body, configWith(withRecordPage()), unusedRender, unusedPlugins);

    it('refuses a parameter not given, naming it', async () => {
      expect(await previewOf({ spaceId: 1, pageRef: 'record', includeHtml: false })).toEqual({
        ok: false,
        error: 'missing',
        message: '"record" is at /spaces/:spaceId: give routeParams its spaceId — { "spaceId": "…" }'
      });
    });

    it('opens it at its folder’s path with the parameter filled, and says a look sees it signed out', async () => {
      const res = await previewOf({
        spaceId: 1,
        pageRef: 'record',
        routeParams: { spaceId: '42' },
        includeHtml: false
      });

      expect(res).toMatchObject({ ok: true, pagePath: '/spaces/42', signedInOnly: true });
    });

    it('refuses route parameters that are not strings', async () => {
      const res = await previewOf({
        spaceId: 1,
        pageRef: 'record',
        // What a caller of the HTTP endpoint may send: the body is JSON, typed only by what it was meant to be.
        routeParams: { spaceId: 42 } as unknown as Record<string, string>,
        includeHtml: false
      });

      expect(res).toMatchObject({ ok: false, error: 'bad-value' });
    });
  });

  // A caller on the way to a screenshot reads the token and the path, never the HTML: the browser renders the
  // same draft again from the token, so rendering it here would be the second of two server renders per image.
  it('skips the render for includeHtml:false, and still mints the token and the path', async () => {
    const offline = { schema: buildSpace().schema, style: buildSpace().style };
    const draftStore = createMemoryDraftStore();
    const config = {
      adapters: { space: { document: () => Promise.resolve(offline) } },
      draftStore
    } as unknown as Parameters<typeof createPreview>[1];
    const render = (() => {
      throw new Error('the page must not be rendered when the caller did not ask for the HTML');
    }) as unknown as Parameters<typeof createPreview>[2];

    const res = await createPreview({ spaceId: 1, includeHtml: false }, config, render, unusedPlugins);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.html).toBe('');
      expect(res.pagePath).toMatch(/^\//);
      expect(res.token).toBeTruthy();
      expect(draftStore.take(res.token as string)).toBeTruthy();
    }
  });

  // A dry run's look drew the batch's new element without the class the same batch made: the page draws `style.cache`,
  // and the preview kept the stored one.
  it('draws the batch’s own classes: the stylesheet is compiled from the batch’s style', async () => {
    const offline = { schema: buildSpace().schema, style: buildSpace().style };
    const draftStore = createMemoryDraftStore();
    const config = {
      adapters: { space: { document: () => Promise.resolve(offline) } },
      draftStore
    } as unknown as Parameters<typeof createPreview>[1];

    const res = await createPreview(
      {
        spaceId: 1,
        includeHtml: false,
        operations: [
          { type: 'upsertDefinition', ref: 'zz-test-banner', desktop: { 'background-color': '#ff3b7f' } },
          {
            type: 'upsertElement',
            pageRef: 'home',
            element: { ref: 'banner', type: 'paragraph', props: { content: 'Hi' }, style: { base: ['zz-test-banner'] } }
          }
        ]
      },
      config,
      unusedRender,
      unusedPlugins
    );

    expect(res.ok).toBe(true);
    const drawn = res.ok ? await draftStore.take(res.token as string) : undefined;
    expect(drawn?.data.style.cache).toContain('zz-test-banner');
    expect(drawn?.data.style.cache).toContain('#ff3b7f');
  });
});

// The one way to see a saved page — its outline by default, its HTML or a picture when asked.
describe('MCP plitzi_look tool', () => {
  const previewToolDef = () => tools.find(t => t.name === 'plitzi_look');
  const screenshotToolDef = previewToolDef;

  it('is registered as a read tool', () => {
    expect(previewToolDef()?.access).toBe('read');
  });

  it('refuses with not-allowed when no preview client is wired', async () => {
    const res = (await previewToolDef()?.execute(
      {},
      { space: buildSpace(), env: { environment: 'main' }, persisters: {} }
    )) as {
      error?: string;
    };
    expect(res.error).toBe('not-allowed');
  });

  it('forwards to the preview client and returns its html + meta', async () => {
    const preview = {
      render: () =>
        Promise.resolve({ ok: true as const, pagePath: '/', html: '<!doctype html><html></html>', stateVersion: 'v1' })
    };
    const res = (await previewToolDef()?.execute(
      { pageRef: 'home', view: 'html' },
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview }
    )) as { html?: string; pagePath?: string; stateVersion?: string };
    expect(res.html).toContain('<!doctype html>');
    expect(res.pagePath).toBe('/');
    expect(res.stateVersion).toBe('v1');
  });

  const okPreview = {
    render: () =>
      Promise.resolve({
        ok: true as const,
        token: 't',
        pagePath: '/',
        html: '<!doctype html><html></html>',
        stateVersion: 'v1'
      })
  };

  it('returns image content when the browser service succeeds', async () => {
    const screenshot = {
      capture: () =>
        Promise.resolve({ ok: true as const, images: [{ label: 'desktop', mimeType: 'image/png', data: 'AAAA' }] })
    };
    const res = (await screenshotToolDef()?.execute(
      { viewport: 'desktop', view: 'image' },
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview: okPreview, screenshot }
    )) as { content?: Array<{ type: string; data?: string; mimeType?: string }> };
    const image = res.content?.find(c => c.type === 'image');
    expect(image).toMatchObject({ type: 'image', data: 'AAAA', mimeType: 'image/png' });
  });

  // The renderer's address names no space, and a draft is served only where its space is named: in a cluster every
  // picture was the renderer's 404, and the look answered the HTML instead.
  it('has the browser present the space’s credential, when the host has one', async () => {
    const asked: string[] = [];
    const screenshot = {
      capture: ({ pagePath }: { pagePath: string }) => {
        asked.push(pagePath);

        return Promise.resolve({
          ok: true as const,
          images: [{ label: 'desktop', mimeType: 'image/png', data: 'AAAA' }]
        });
      }
    };
    await screenshotToolDef()?.execute(
      { view: 'image' },
      {
        space: buildSpace(),
        env: { environment: 'main' },
        persisters: {},
        spaceId: 1,
        preview: okPreview,
        screenshot,
        renderCredential: () => Promise.resolve('pk_space one')
      }
    );

    expect(asked).toEqual(['/?access-token=pk_space%20one']);
  });

  it('falls back to the HTML preview with a warning when the browser service fails', async () => {
    const screenshot = {
      capture: () => Promise.resolve({ ok: false as const, error: 'SCREENSHOT_UNREACHABLE', message: 'pod down' })
    };
    const res = (await screenshotToolDef()?.execute(
      {},
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview: okPreview, screenshot }
    )) as { warning?: string; html?: string };
    expect(res.warning).toBe('SCREENSHOT_UNAVAILABLE');
    expect(res.html).toContain('<!doctype html>');
  });

  // The image path never reads the HTML, and rendering it means the server renders the page twice per screenshot.
  it('asks the preview not to render the HTML when it is going to capture an image', async () => {
    const asked: Array<boolean | undefined> = [];
    const preview = {
      render: (body: { includeHtml?: boolean }) => {
        asked.push(body.includeHtml);

        return Promise.resolve({ ok: true as const, token: 't', pagePath: '/', html: '', stateVersion: 'v1' });
      }
    };
    const screenshot = {
      capture: () =>
        Promise.resolve({ ok: true as const, images: [{ label: 'desktop', mimeType: 'image/png', data: 'AAAA' }] })
    };

    await screenshotToolDef()?.execute(
      {},
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview, screenshot }
    );

    expect(asked).toEqual([false]);
  });

  it('renders the HTML only on the fallback, once the capture has already failed', async () => {
    const asked: Array<boolean | undefined> = [];
    const preview = {
      render: (body: { includeHtml?: boolean }) => {
        asked.push(body.includeHtml);

        return Promise.resolve({
          ok: true as const,
          token: 't',
          pagePath: '/',
          html: body.includeHtml === false ? '' : '<!doctype html><html></html>',
          stateVersion: 'v1'
        });
      }
    };
    const screenshot = {
      capture: () => Promise.resolve({ ok: false as const, error: 'SCREENSHOT_UNREACHABLE', message: 'pod down' })
    };

    const res = (await screenshotToolDef()?.execute(
      {},
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview, screenshot }
    )) as { warning?: string; html?: string };

    expect(asked).toEqual([false, undefined]);
    expect(res.html).toContain('<!doctype html>');
  });

  it('reads the page as assistive technology does by default, and lists what has no name, without an image', async () => {
    const asked: Array<string[] | undefined> = [];
    const screenshot = {
      capture: (input: { views?: string[] }) => {
        asked.push(input.views);

        return Promise.resolve({
          ok: true as const,
          images: [],
          accessibility: [{ label: 'desktop', outline: '- navigation "Main":\n  - link "Docs"\n  - button\n- img' }]
        });
      }
    };

    const res = (await screenshotToolDef()?.execute(
      {},
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview: okPreview, screenshot }
    )) as { content?: unknown; accessibility?: unknown; hint?: string };

    expect(asked).toEqual([['accessibility']]);
    expect(res.content).toBeUndefined();
    expect(res.accessibility).toEqual([
      {
        viewport: 'desktop',
        outline: '- navigation "Main":\n  - link "Docs"\n  - button\n- img',
        unnamed: [
          { role: 'button', line: 3 },
          { role: 'img', line: 4 }
        ]
      }
    ]);
    expect(res.hint).toContain('`alt`');
  });

  it('says so when the browser service answers without the accessibility tree', async () => {
    const screenshot = {
      capture: () =>
        Promise.resolve({ ok: true as const, images: [{ label: 'desktop', mimeType: 'image/png', data: 'AAAA' }] })
    };

    const res = (await screenshotToolDef()?.execute(
      { view: 'both' },
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview: okPreview, screenshot }
    )) as { content?: Array<{ type: string; text?: string }> };

    const meta = res.content?.find(c => c.type === 'text')?.text ?? '';
    expect(JSON.parse(meta)).toMatchObject({ warning: 'ACCESSIBILITY_UNSUPPORTED' });
    expect(res.content?.some(c => c.type === 'image')).toBe(true);
  });

  it('falls back to HTML when no browser service is wired', async () => {
    const res = (await screenshotToolDef()?.execute(
      {},
      { space: buildSpace(), env: { environment: 'main' }, persisters: {}, spaceId: 1, preview: okPreview }
    )) as { warning?: string; html?: string };
    expect(res.warning).toBe('SCREENSHOT_DISABLED');
    expect(res.html).toContain('<!doctype html>');
  });
});
