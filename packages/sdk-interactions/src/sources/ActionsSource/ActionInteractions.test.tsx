import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { onSpaceMaintenance } from '@plitzi/sdk-shared/maintenance';

import ActionInteractions from './ActionInteractions';
import InteractionsContext from '../../InteractionsContext';

import type { InteractionsContextValue } from '../../InteractionsContext';
import type { InteractionCallback } from '@plitzi/sdk-shared';

const endpoint = vi.hoisted<{ value: string | undefined }>(() => ({ value: '/_action' }));
/** What the builder seeds when it is the one mounting: the actions this space has, and whether anything will run
 *  them. A rendered page has neither, which is the default here. */
const authoring = vi.hoisted<{ catalog: unknown[]; available: boolean | undefined }>(() => ({
  catalog: [],
  available: undefined
}));

/** Every run is recorded for the dev-tools as it is SENT; these are the calls that go to that store. */
const recorded = vi.hoisted(() => ({
  start: vi.fn(() => 'run-1'),
  update: vi.fn(),
  progress: vi.fn(),
  /** The handle the dev-tools panel stops a live run with. */
  register: vi.fn(),
  release: vi.fn()
}));

vi.mock('@plitzi/sdk-shared/store', () => ({
  // The real hook answers one value for a path and a tuple for a list of them. The component asks for both
  // shapes, so the stand-in has to as well.
  useCommonStore: (path: string | string[]) =>
    Array.isArray(path) ? [[authoring.catalog, authoring.available]] : [endpoint.value],
  recordActionRun: recorded.start,
  updateActionRun: recorded.update,
  recordActionProgress: recorded.progress,
  registerActionCanceller: recorded.register,
  releaseActionCanceller: recorded.release
}));

const warning = vi.hoisted(() => vi.fn());
const info = vi.hoisted(() => vi.fn());
const success = vi.hoisted(() => vi.fn());

vi.mock('@plitzi/sdk-shared/devTools', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-shared/devTools')>()),
  pConsole: { warning, info, success }
}));

const invalidateAfterWrite = vi.hoisted(() => vi.fn(() => Promise.resolve()));

vi.mock('@plitzi/sdk-shared/queries', () => ({ invalidateAfterWrite }));

type RunCallback = (
  params: Record<string, unknown>,
  context?: { hostElementId?: string }
) => Promise<Record<string, unknown>>;

/** A param definition as this test reads it, across every branch of the union that describes one. */
type ParamShape = {
  label?: string;
  type?: string | ((params: Record<string, unknown>) => string);
  options?: { label: string; value: string }[];
};

const interactionTrigger = vi.fn();

const mount = () => {
  let registered: Record<string, InteractionCallback> = {};
  const interactions = {
    interactionsManager: { interactionTrigger },
    useInteractions: ({ callbacks }: { callbacks?: Record<string, InteractionCallback> }) => {
      registered = callbacks ?? {};
    }
  } as unknown as InteractionsContextValue;

  render(
    <InteractionsContext value={interactions}>
      <ActionInteractions />
    </InteractionsContext>
  );

  return {
    run: registered.runServerAction.callback as unknown as RunCallback,
    cancel: registered.cancelServerAction.callback as unknown as RunCallback,
    /**
     * The step as the EDITOR sees it: params are read as a function of what the node already says.
     *
     * Typed loosely on purpose — the union that describes a param narrows `options` away for the text case, and
     * this is the one place that reads across the whole shape rather than rendering one of them.
     */
    paramsFor: (nodeParams: Record<string, unknown>): Record<string, ParamShape> => {
      const { params } = registered.runServerAction;

      return (typeof params === 'function' ? params(nodeParams) : params) as unknown as Record<string, ParamShape>;
    }
  };
};

const jsonResponse = (status: number, payload: Record<string, unknown>) =>
  ({ ok: status < 400, status, json: () => Promise.resolve(payload) }) as Response;

describe('ActionInteractions', () => {
  beforeEach(() => {
    endpoint.value = '/_action';
    authoring.catalog = [];
    authoring.available = undefined;
    recorded.start.mockClear();
    recorded.update.mockClear();
    recorded.progress.mockClear();
    recorded.register.mockClear();
    recorded.release.mockClear();
    warning.mockClear();
    info.mockClear();
    success.mockClear();
    interactionTrigger.mockClear();
    invalidateAfterWrite.mockClear();
  });

  it('tells the page’s cached requests a completed run may have changed what they read', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(200, { runId: 'r1', status: 'completed', output: {} })))
    );

    await mount().run({ actionId: 'save', input: '{}', mode: 'await' });

    expect(invalidateAfterWrite).toHaveBeenCalledWith({ mode: undefined, fallback: 'all', elements: undefined });
  });

  it('passes on what the step asked to refresh', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(200, { runId: 'r1', status: 'completed', output: {} })))
    );

    await mount().run({
      actionId: 'save',
      input: '{}',
      mode: 'await',
      invalidateQueries: 'elements',
      invalidateElements: ['members']
    });

    expect(invalidateAfterWrite).toHaveBeenCalledWith({ mode: 'elements', fallback: 'all', elements: ['members'] });
  });

  it('leaves the cached requests alone when the run did not happen', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(409, { error: 'already running', reason: 'duplicate' })))
    );

    await mount().run({ actionId: 'save', input: '{}', mode: 'await' });

    expect(invalidateAfterWrite).not.toHaveBeenCalled();
  });

  it('posts the action by name and answers its output', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve(jsonResponse(200, { runId: 'r1', status: 'completed', output: { total: 9 } }))
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await mount().run({ actionId: 'quote', input: '{"amount": 3}', mode: 'await' });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit & { body: string }];
    expect(url).toBe('/_action');
    // With the key its tries share (`deliverCall`): kept for later, it is the run this one began, never a second.
    expect(JSON.parse(init.body)).toEqual({
      actionId: 'quote',
      input: { amount: 3 },
      idempotencyKey: expect.stringMatching(/^call-[0-9a-f]{32}$/) as string
    });
    expect(result).toEqual({ status: 'completed', runId: 'r1', output: { total: 9 } });
  });

  /** A param carrying twig is resolved before the callback runs, and the resolver hands back the result's own
   *  type — so an input with a binding in it arrives as an OBJECT. Taking only the string posted `{}`, which is
   *  every real input: the ones with no token are the exception, not the rule. */
  it('posts an input the flow engine already resolved into an object', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(200, { runId: 'r2', status: 'completed', output: {} })));
    vi.stubGlobal('fetch', fetchMock);

    await mount().run({ actionId: 'quote', input: { city: 'Berlin', weightKg: 2 }, mode: 'await' });

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit & { body: string }];
    expect(JSON.parse(init.body)).toMatchObject({ actionId: 'quote', input: { city: 'Berlin', weightKg: 2 } });
  });

  it('does not wait for a detached run, and keeps it alive across a navigation', async () => {
    let settle: (value: Response) => void = () => undefined;
    const fetchMock = vi.fn(
      () =>
        new Promise<Response>(resolve => {
          settle = resolve;
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    // Resolves while the request is still in flight — that is the whole difference between the two modes.
    const result = await mount().run({ actionId: 'send-email', input: '{}', mode: 'detached' });

    expect(result).toMatchObject({ accepted: true });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.keepalive).toBe(true);

    settle(jsonResponse(200, {}));
  });

  it('reports a detached run back to the element that launched it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(200, { runId: 'r9', status: 'completed', output: { sent: true } })))
    );

    await mount().run({ actionId: 'send-email', input: '{}', mode: 'detached' }, { hostElementId: 'button1' });
    // The step already returned; the report lands when the server answers, which is the whole point of onFlowEnd.
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(interactionTrigger).toHaveBeenCalledWith(
      'button1',
      'onFlowEnd',
      expect.objectContaining({ actionId: 'send-email', runId: 'r9', status: 'completed' })
    );
  });

  // A detached run is invisible by construction: the flow returned and the page moved on. Without a log entry the
  // only honest answer to "did anything happen?" is a network tab.
  it('shows a detached run in the dev-tools log, as it starts and when it lands', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(200, { runId: 'r1', status: 'completed', output: {} })))
    );

    await mount().run({ actionId: 'send-email', input: '{}', mode: 'detached' }, { hostElementId: 'button1' });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(info).toHaveBeenCalledTimes(1);
    expect(success).toHaveBeenCalledTimes(1);
  });

  it('reports a refused detached run as an error, with the server’s reason', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(409, { error: 'already running', reason: 'duplicate' })))
    );

    await mount().run({ actionId: 'send-email', input: '{}', mode: 'detached' }, { hostElementId: 'button1' });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(interactionTrigger).toHaveBeenCalledWith(
      'button1',
      'onFlowError',
      expect.objectContaining({ reason: 'duplicate' })
    );
  });

  it('names the server’s reason when a run is refused', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(409, { error: 'already running', reason: 'duplicate' })))
    );

    const result = await mount().run({ actionId: 'quote', input: '{}', mode: 'await' });

    expect(result).toMatchObject({ status: 'failed', reason: 'duplicate' });
    expect(warning).toHaveBeenCalled();
  });

  // A page drawn before its space went under maintenance: the run is refused, and the page told, to load that page.
  it('tells the page its space went under maintenance when a run is refused for it', async () => {
    const heard = vi.fn();
    const stop = onSpaceMaintenance(heard);
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(503, { error: 'Back soon', reason: 'maintenance' })))
    );

    const result = await mount().run({ actionId: 'quote', input: '{}', mode: 'await' });
    stop();

    expect(result).toMatchObject({ status: 'failed', reason: 'maintenance' });
    expect(heard).toHaveBeenCalledWith({ url: '/_action' });
  });

  it('reports a refused awaited run to the element that launched it, as every other mode does', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(409, { error: 'board is full', reason: 'refused', runId: 'run-9' })))
    );

    await mount().run({ actionId: 'apply', input: '{}', mode: 'await' }, { hostElementId: 'board1' });

    expect(interactionTrigger).toHaveBeenCalledWith('board1', 'onFlowError', {
      actionId: 'apply',
      runId: 'run-9',
      error: 'board is full',
      reason: 'refused'
    });
  });

  it.each(['await', 'detached'] as const)('reports a %s run the server answered failed as an error', async mode => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(200, { status: 'failed', runId: 'run-3', error: 'No seats left' })))
    );

    await mount().run({ actionId: 'book', input: '{}', mode }, { hostElementId: 'button1' });
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(interactionTrigger).toHaveBeenCalledWith('button1', 'onFlowError', {
      actionId: 'book',
      runId: 'run-3',
      error: 'No seats left',
      reason: 'failed'
    });
    expect(interactionTrigger).not.toHaveBeenCalledWith('button1', 'onFlowEnd', expect.anything());
  });

  // A spec told a refusal only by its words; its code reaches the flow, and the step's answer.
  it('hands a refusal’s code to the flow beside its words', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(200, { status: 'failed', runId: 'run-4', error: 'You are banned', code: 'banned' })
        )
      )
    );

    const answered = await mount().run({ actionId: 'vote', input: '{}', mode: 'await' }, { hostElementId: 'button1' });

    expect(answered).toMatchObject({ status: 'failed', error: 'You are banned', code: 'banned' });
    expect(interactionTrigger).toHaveBeenCalledWith(
      'button1',
      'onFlowError',
      expect.objectContaining({ code: 'banned' })
    );
  });

  it('cancels a run by id, and reads the server’s answer', async () => {
    const fetchMock = vi.fn(() =>
      Promise.resolve({ ok: true, status: 204, json: () => Promise.resolve({}) } as Response)
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await mount().cancel({ runId: 'run-7' });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/_action/run/run-7');
    expect(init.method).toBe('DELETE');
    expect(result).toEqual({ cancelled: true });
  });

  it('reports a run it was not allowed to cancel as not cancelled', async () => {
    // The server answers 404 for a run that is not there AND for one that is not yours: telling them apart would
    // be an oracle for which run ids are live.
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}) } as Response))
    );

    expect(await mount().cancel({ runId: 'someone-elses' })).toEqual({ cancelled: false });
  });

  /** A server that is down is not a server that refused: the fetch REJECTS rather than answering. Reported the
   *  same way all the same — the flow carries on with a result it can bind, and the element that fired the step
   *  hears about it — because to a page the two are one event: the run did not happen. */
  it('reports a server it could not reach as a failed run, not as a thrown step', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('Failed to fetch')))
    );

    const result = await mount().run({ actionId: 'quote', input: '{}', mode: 'await' }, { hostElementId: 'button1' });

    expect(result).toMatchObject({ status: 'failed', reason: 'failed', output: {} });
    expect(warning).toHaveBeenCalled();
    expect(interactionTrigger).toHaveBeenCalledWith(
      'button1',
      'onFlowError',
      expect.objectContaining({ actionId: 'quote', reason: 'failed' })
    );
  });

  /**
   * The identifier used to be free text — a value the editor knew and the author had to go and look up. This is
   * the same move `navigate` makes with the page list: the options come from whoever holds them.
   */
  it('offers the space’s own actions when the editor knows them, and stays typeable when it does not', () => {
    authoring.catalog = [{ identifier: 'shipping-quote', name: 'Shipping quote', input: {} }];

    const offered = mount().paramsFor({});

    expect(offered.actionId.options).toEqual([{ label: 'Shipping quote (shipping-quote)', value: 'shipping-quote' }]);
    expect(typeof offered.actionId.type === 'function' && offered.actionId.type({})).toBe('select');

    // A rendered page knows nothing, and a control that offered an empty list there would be worse than a box.
    authoring.catalog = [];

    const bare = mount().paramsFor({});

    expect(typeof bare.actionId.type === 'function' && bare.actionId.type({})).toBe('text');
  });

  /** The server drops every key the action did not declare. An author reading `{}` has no way to know which. */
  it('names the fields the chosen action declares on the control that has to satisfy them', () => {
    authoring.catalog = [
      {
        identifier: 'shipping-quote',
        name: 'Shipping quote',
        input: { city: { type: 'text', required: true }, weightKg: { type: 'number' } }
      }
    ];

    const offered = mount().paramsFor({ actionId: 'shipping-quote' });

    expect(offered.input.label).toBe('Input — city*: text, weightKg: number');
  });

  /**
   * A streaming step returns the moment the stream opens, so an id that only arrives in the `done` frame is an id
   * nobody can cancel with. The server puts it on the response head for exactly this.
   */
  it('reads a streaming run’s id off the response head, so it can be cancelled', async () => {
    const body = new ReadableStream<Uint8Array>({
      start: controller => {
        controller.enqueue(new TextEncoder().encode('event: done\ndata: {"status":"completed"}\n\n'));
        controller.close();
      }
    });
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(body, { status: 200, headers: { 'X-Plitzi-Run-Id': 'run-42' } })))
    );

    const result = await mount().run({ actionId: 'quote', input: '{}', mode: 'stream' }, { hostElementId: 'button1' });

    expect(result).toMatchObject({ status: 'streaming', runId: 'run-42' });
  });

  /**
   * The dev-tools panel is the only place a `detached` or `stream` run is visible at all: one is not awaited and
   * the other returns before its frames arrive, so neither leaves anything in the flow to bind to.
   */
  it('records every run for the dev-tools, and how it ended', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(200, { runId: 'r9', status: 'completed', output: { total: 3 }, trace: [{ status: 'success' }] })
        )
      )
    );

    await mount().run({ actionId: 'quote', input: '{"city":"Berlin"}', mode: 'await' });

    expect(recorded.start).toHaveBeenCalledWith(
      expect.objectContaining({ actionId: 'quote', mode: 'await', input: { city: 'Berlin' } })
    );
    // The server's own steps, which only a dev server or an authoring request is sent — this is what puts a
    // SERVER run in the dev-tools beside the client flows.
    expect(recorded.update).toHaveBeenCalledWith(
      'run-1',
      expect.objectContaining({ status: 'completed', runId: 'r9', trace: [{ status: 'success' }] })
    );
  });

  it('records a refusal with the server’s own reason', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(jsonResponse(409, { reason: 'duplicate', runId: 'r1' })))
    );

    await mount().run({ actionId: 'quote', input: '{}', mode: 'await' });

    expect(recorded.update).toHaveBeenCalledWith(
      'run-1',
      expect.objectContaining({ status: 'failed', reason: 'duplicate' })
    );
  });

  /**
   * The dev-tools' Cancel is the handle a run gives back while it is still happening — which for an awaited or
   * detached run is the ONLY handle there is, since the server's id does not exist on this side until it answers.
   * Aborting the request is what the socket close turns into a stopped flow on the server.
   */
  it('hands the panel a way to stop a run that is still going', async () => {
    let settled: (value: Response) => void = () => undefined;
    const inFlight = new Promise<Response>(resolve => {
      settled = resolve;
    });
    const fetchMock = vi.fn(() => inFlight);
    vi.stubGlobal('fetch', fetchMock);

    const running = mount().run({ actionId: 'quote', input: '{}', mode: 'await' });

    expect(recorded.register).toHaveBeenCalledWith('run-1', expect.any(Function));

    // The panel presses Cancel: the request is aborted, and the run says so rather than reading as a failure.
    (recorded.register.mock.calls[0] as unknown as [string, () => void])[1]();

    expect(recorded.update).toHaveBeenCalledWith(
      'run-1',
      expect.objectContaining({ status: 'aborted', cancellable: false })
    );

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.signal as AbortSignal).aborted, 'the request was left running').toBe(true);

    settled(jsonResponse(200, { runId: 'r1', status: 'completed', output: {} }));
    await running;
  });

  it('reports a stream it could not open the same way', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('Failed to fetch')))
    );

    const result = await mount().run({ actionId: 'quote', input: '{}', mode: 'stream' }, { hostElementId: 'button1' });

    expect(result).toMatchObject({ status: 'failed', reason: 'failed' });
    expect(interactionTrigger).toHaveBeenCalledWith(
      'button1',
      'onFlowError',
      expect.objectContaining({ reason: 'failed' })
    );
  });

  it('answers a cancellation it could not deliver as not cancelled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('Failed to fetch')))
    );

    expect(await mount().cancel({ runId: 'run-7' })).toEqual({ cancelled: false });
  });

  it('stays inert, and says so once, when the page has no server tier', async () => {
    endpoint.value = undefined;
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const result = await mount().run({ actionId: 'quote', input: '{}', mode: 'await' });

    expect(result).toMatchObject({ status: 'skipped' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warning).toHaveBeenCalledTimes(1);
  });
});
