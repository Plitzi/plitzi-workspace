import { describe, expect, it } from 'vitest';

import { ActionRefusal } from '@plitzi/sdk-shared/functions';

import { createActionResolver } from './renderResolver';
import { tasksOf } from '../../functions/tests/tasksOf';
import { createActionsModule } from '../module';

import type { RscElementResolver } from '@plitzi/sdk-kernel/engine';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { ActionEntry, Element, ElementInteraction } from '@plitzi/sdk-shared';
import type { FunctionTask } from '@plitzi/sdk-shared/functions';

const node = (id: string, overrides: Partial<ElementInteraction> = {}): ElementInteraction => ({
  id,
  title: id,
  type: 'task',
  action: '',
  params: {},
  preview: {},
  elementId: null,
  beforeNode: '',
  afterNode: '',
  flowId: 'flow',
  enabled: true,
  ...overrides
});

const entry: ActionEntry = {
  id: 'post-page',
  document: {
    name: 'Post page',
    nodes: {
      start: node('start', {
        type: 'trigger',
        action: 'render',
        params: { access: 'public', input: '{"slug":{"type":"text","required":true}}' },
        afterNode: 'load'
      }),
      load: node('load', {
        action: 'transform.json',
        afterNode: 'out',
        params: { value: '{"title":"Hello","draftNotes":"internal only"}' }
      }),
      out: node('out', {
        action: 'flow.output',
        params: { values: '{"title": "{{ load.value.title }}", "slug": "{{ input.slug }}"}' }
      })
    }
  }
};

const element = (attributes: Record<string, unknown>, bindings?: Element['definition']['bindings']): Element =>
  ({
    id: 'provider1',
    attributes,
    definition: {
      type: 'apiContainer',
      label: 'Post',
      rootId: 'root',
      items: [],
      styleSelectors: { base: '' },
      runtime: 'server',
      ...(bindings ? { bindings } : {})
    }
  }) as unknown as Element;

// `null` means the space does not have it. An explicit `undefined` would fall back to the default parameter,
// which is how the "missing action" case quietly tested the opposite of what it says.
const asked: { at?: { environment: string; revision: number } }[] = [];

const resolverFor = (action: ActionEntry | null = entry) => {
  const found = action ?? undefined;
  const lookups = {
    getAction: (_spaceId: number, _actionId: string, at?: { environment: string; revision: number }) => {
      asked.push({ at });

      return Promise.resolve(found);
    }
  };

  return createActionResolver(lookups, createActionsModule({ lookups }));
};

// The render carries the revision it is being served at, and the resolver reads the action as of it — and leaves
// what it ran on the same request, which is the only way a render run reaches a debugger.
const buildReq = (): SSRRequest =>
  ({ ctx: { spaceDeployment: { environment: 'production', revision: 4 } } }) as unknown as SSRRequest;

const render = (
  resolver: RscElementResolver,
  attributes: Record<string, unknown>,
  signal = new AbortController().signal,
  req: SSRRequest = buildReq(),
  bindings?: Element['definition']['bindings']
) =>
  resolver({
    element: element(attributes, bindings),
    flat: {},
    routeParams: { slug: 'hello-world' },
    queryParams: {},
    templateData: {
      variables: {},
      routeParams: { slug: 'hello-world' },
      queryParams: {},
      origin: '',
      paintedKeys: new Set(),
      state: {}
    },
    req,
    spaceId: 1,
    environment: 'main',
    user: undefined,
    signal
  });

const resolve = (attributes: Record<string, unknown>, action: ActionEntry | null = entry) =>
  render(resolverFor(action), attributes);

describe('createActionResolver', () => {
  it('feeds the element with what the action answered', async () => {
    const slice = await resolve({ action: 'post-page' });

    expect(slice).toEqual({ title: 'Hello', slug: 'hello-world' });
  });

  // A render slice is serialized into the page, so anything the output step did not name would be published to
  // every visitor of that URL — the reason this path returns `output` and never the flow scope.
  it('publishes nothing the output step did not name', async () => {
    const slice = await resolve({ action: 'post-page' });

    expect(JSON.stringify(slice)).not.toContain('internal only');
  });

  // A conversation's provider bound `{ with: routeParams.username }` was rendered with no `with` — refused on every
  // load, logged with a stack — and the browser asked again to draw it: what reads the address is the server's to read.
  it('resolves an input bound to the address, as the browser does', async () => {
    const slice = (await render(resolverFor(), { action: 'post-page' }, new AbortController().signal, buildReq(), {
      attributes: [
        {
          id: 'b1',
          to: 'input.slug',
          source: 'navigation.routeParams.slug',
          transformers: [
            { action: 'twigTemplate', params: { template: "{{ source ~ '-bound' }}", returnMode: 'value' } }
          ]
        }
      ]
    })) as { slug: string };

    expect(slice.slug).toBe('hello-world-bound');
  });

  // A run read only `invalid_input` in the server's log, and read the server's code to learn which field.
  it('says which field a refused input lacks, in the refusal it logs', async () => {
    const failure: unknown = await resolverFor()({
      element: element({ action: 'post-page' }),
      flat: {},
      routeParams: {},
      queryParams: {},
      templateData: { variables: {}, routeParams: {}, queryParams: {}, origin: '', paintedKeys: new Set(), state: {} },
      req: buildReq(),
      spaceId: 1,
      environment: 'main',
      user: undefined,
      signal: new AbortController().signal
    }).catch((error: unknown) => error);

    expect((failure as Error).message).toBe(
      'Action "post-page" refused this render: invalid_input — Invalid input: slug'
    );
  });

  it('takes the page route params as input', async () => {
    const slice = (await resolve({ action: 'post-page' })) as { slug: string };

    expect(slice.slug).toBe('hello-world');
  });

  /**
   * What a refresh asks for — `reloadApi`'s input, a bound `input` — is what the provider wants THIS time, so it wins
   * over the input the element was saved with. Saved last, a reload could never change what it had been saved asking.
   */
  it('asks with what a refresh asked for over the input the element was saved with', async () => {
    const req = { ctx: { ...buildReq().ctx, rscParams: { slug: 'asked-now' } } } as unknown as SSRRequest;
    const slice = (await render(
      resolverFor(),
      { action: 'post-page', input: { slug: 'saved' } },
      new AbortController().signal,
      req
    )) as { slug: string };

    expect(slice.slug).toBe('asked-now');
  });

  // The element and the action it names were published together, so a page rendered at revision 4 reads the flow
  // as it was at revision 4.
  it('reads the action as of the revision being rendered', async () => {
    asked.length = 0;

    await resolve({ action: 'post-page' });

    // Both halves from the deployment record, so they can never name a snapshot nobody published.
    expect(asked[0].at).toEqual({ environment: 'production', revision: 4 });
  });

  /**
   * Two visitors of one URL get one run, and the same answer object out of it.
   *
   * Before, they got neither: single-flight keys on the caller and the input, every anonymous render shares both,
   * and whichever arrived second had its section refused as a duplicate. Now they do not race at all — the second
   * joins the first — which is what a page being read by many people at once should cost.
   */
  it('answers concurrent renders of the same page from one run', async () => {
    const resolver = resolverFor();

    const [first, second] = await Promise.all([
      render(resolver, { action: 'post-page' }),
      render(resolver, { action: 'post-page' })
    ]);

    expect(first).toEqual({ title: 'Hello', slug: 'hello-world' });
    expect(second, 'the second render ran the flow again').toBe(first);
  });

  /** What the author asked for on the trigger step, honoured: the answer is served again without running the
   *  flow. Off unless declared — only the author knows whether their page may repeat itself. */
  it('reuses an answer for as long as the render trigger says', async () => {
    const cached: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: {
          ...entry.document.nodes,
          start: {
            ...entry.document.nodes.start,
            params: { ...entry.document.nodes.start.params, cacheSeconds: '60' }
          }
        }
      }
    };
    const resolver = resolverFor(cached);

    const first = await render(resolver, { action: 'post-page' });
    const second = await render(resolver, { action: 'post-page' });

    expect(second, 'the flow ran again inside its own reuse window').toBe(first);
  });

  /** Different questions are still different runs: sharing is keyed by everything that can change the answer. */
  it('does not share between renders that would answer differently', async () => {
    const resolver = resolverFor();

    const [first, second] = await Promise.all([
      render(resolver, { action: 'post-page', input: { who: 'ana' } }),
      render(resolver, { action: 'post-page', input: { who: 'bob' } })
    ]);

    expect(second).not.toBe(first);
  });

  /** One product serving many businesses: the same page of two of them is two questions, each answered with its own. */
  it('does not share between renders of two tenants of the space', async () => {
    const perTenant: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: {
          ...entry.document.nodes,
          out: { ...entry.document.nodes.out, params: { values: '{"salon": "{{ tenant.slug }}"}' } }
        }
      }
    };
    const resolver = resolverFor(perTenant);
    const tenantReq = (id: number, slug: string): SSRRequest =>
      ({
        ctx: { spaceDeployment: { environment: 'production', revision: 4, tenant: { id, slug, basePath: `/${slug}` } } }
      }) as unknown as SSRRequest;
    const signal = new AbortController().signal;

    const [lola, north] = await Promise.all([
      render(resolver, { action: 'post-page' }, signal, tenantReq(1, 'lola')),
      render(resolver, { action: 'post-page' }, signal, tenantReq(2, 'north'))
    ]);

    expect(lola).toEqual({ salon: 'lola' });
    expect(north, 'one business was drawn with another’s data').toEqual({ salon: 'north' });
  });

  /** The page's error state is reached by the slice being ABSENT — that is how `resolveRscData` reports a
   *  provider that did not resolve. A failed run answers an empty output, and publishing that would tell the
   *  element it resolved to nothing: an empty section where the truth is a failed fetch. */
  it('publishes nothing for a run that did not complete', async () => {
    const failing: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: {
          ...entry.document.nodes,
          load: { ...entry.document.nodes.load, action: 'flow.fail', params: { message: 'no route to host' } }
        }
      }
    };

    await expect(resolve({ action: 'post-page' }, failing)).rejects.toThrow(/failed/);
  });

  // The log said "ended as failed" and nothing of why, as an error with its stack, for every guest's page.
  it('says why a run did not complete, in its step’s words — a refusal marked as one', async () => {
    const failing: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: {
          ...entry.document.nodes,
          load: {
            ...entry.document.nodes.load,
            action: 'flow.fail',
            params: { message: 'There is no room at this address.' }
          }
        }
      }
    };

    const failure: unknown = await resolve({ action: 'post-page' }, failing).catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).message).toBe('Action "post-page" ended as failed: There is no room at this address.');
    // A step that broke is no refusal: an error, with its stack.
    expect(failure).toMatchObject({ refused: false });
  });

  it('marks a refusal of this visitor as one, with its code and words', async () => {
    const task: FunctionTask<Record<string, never>> = {
      namespace: 'test',
      action: 'closed',
      title: 'Closed',
      params: {},
      run: () => Promise.reject(new ActionRefusal('There is no room at this address.', { code: 'room-not-found' }))
    };
    const refusing: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: { ...entry.document.nodes, load: { ...entry.document.nodes.load, action: 'test.closed', params: {} } }
      }
    };
    const lookups = { getAction: () => Promise.resolve(refusing) };
    const resolver = createActionResolver(lookups, createActionsModule({ lookups, functions: tasksOf(task) }));

    const failure: unknown = await render(resolver, { action: 'post-page' }).catch((error: unknown) => error);

    expect((failure as Error).message).toBe(
      'Action "post-page" ended as failed, refused (room-not-found): There is no room at this address.'
    );
    expect(failure).toMatchObject({ refused: true, said: 'There is no room at this address.' });
  });

  /** The render gave up — its budget ran out, or the visitor left. The run must end with it rather than carry on
   *  holding a slot and a connection for a page that has already been answered. */
  it('ends the run when the render stops waiting for it', async () => {
    const controller = new AbortController();
    const slow: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: {
          ...entry.document.nodes,
          load: { ...entry.document.nodes.load, action: 'flow.delay', params: { milliseconds: '2000' } }
        }
      }
    };

    const pending = render(resolverFor(slow), { action: 'post-page' }, controller.signal);
    controller.abort();

    // `flow.delay` resolves the moment the run is aborted, and the runner reports the run it did not finish.
    await expect(pending).rejects.toThrow(/aborted/);
  });

  /**
   * A render run has no caller to answer to: nobody in the browser started it, so the request is where it has to be
   * left if a debugger is ever to hear about it. Which element it fed included — a page has several.
   */
  it('leaves the run it did on the request, named after the element it fed', async () => {
    const req = buildReq();

    await render(resolverFor(), { action: 'post-page' }, undefined, req);

    expect(req.ctx.actionRuns).toMatchObject([
      { actionId: 'post-page', trigger: 'render', status: 'completed', elementId: 'provider1' }
    ]);
    expect(req.ctx.actionRuns?.[0].steps.map(step => step.id)).toEqual(['load', 'out']);
  });

  /** The run somebody actually needs: an empty section on the page, and the step that emptied it in the request. */
  it('leaves a failed run on the request too, with the step that broke it', async () => {
    const failing: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: {
          ...entry.document.nodes,
          load: { ...entry.document.nodes.load, action: 'flow.fail', params: { message: 'no route to host' } }
        }
      }
    };
    const req = buildReq();

    await expect(render(resolverFor(failing), { action: 'post-page' }, undefined, req)).rejects.toThrow(/failed/);

    expect(req.ctx.actionRuns?.[0]).toMatchObject({ status: 'failed', elementId: 'provider1' });
    expect(req.ctx.actionRuns?.[0].steps.map(step => [step.id, step.status])).toEqual([['load', 'failed']]);
  });

  /**
   * The run a debugger needs most is the slow one: the page stops waiting, is answered without it, and the run ends
   * later — when nobody is left to hear. So it is left on the request the moment the page stops waiting, while the page
   * still has its runs to send.
   */
  it('leaves a run the page stopped waiting for on the request at once', async () => {
    const controller = new AbortController();
    const slow: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: {
          ...entry.document.nodes,
          load: { ...entry.document.nodes.load, action: 'flow.delay', params: { milliseconds: '2000' } }
        }
      }
    };
    const req = buildReq();
    const pending = render(resolverFor(slow), { action: 'post-page' }, controller.signal, req);
    await new Promise(resolve => setTimeout(resolve, 50));

    controller.abort();

    // Synchronously: the abort is the page giving up, and what it sends next is decided right after.
    expect(req.ctx.actionRuns).toMatchObject([
      {
        actionId: 'post-page',
        status: 'aborted',
        elementId: 'provider1',
        error: expect.stringContaining('page stopped waiting') as unknown
      }
    ]);
    await expect(pending).rejects.toThrow(/aborted/);
    // Told once: how the run ended afterwards adds nothing the page could still send.
    expect(req.ctx.actionRuns).toHaveLength(1);
  });

  it('leaves an element that names no action alone', async () => {
    expect(await resolve({ connector: 'cms' })).toBeUndefined();
  });

  it('says which action is missing rather than rendering an empty section silently', async () => {
    await expect(resolve({ action: 'ghost' }, null)).rejects.toThrow(/ghost/);
  });

  it('refuses an action that does not declare the render trigger', async () => {
    // The trigger STEP is the declaration: swap its kind and the action has no way in from a render.
    const callOnly: ActionEntry = {
      ...entry,
      document: {
        ...entry.document,
        nodes: { ...entry.document.nodes, start: { ...entry.document.nodes.start, action: 'call' } }
      }
    };

    // Said for what it lacks: a run's refusal read `forbidden` in a log, the page only "could not be reached".
    await expect(resolve({ action: 'post-page' }, callOnly)).rejects.toThrow(
      'Action "post-page" has no "render" trigger: a server provider reads an action through one'
    );
  });
});
