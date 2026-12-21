import { describe, expect, it, vi } from 'vitest';

import { handleActionCall } from './callHandler';
import { tasksOf } from '../../functions/tests/tasksOf';
import { readKeptCall } from '../jobs/calls';
import { createMemoryJobQueue } from '../jobs/memoryQueue';
import { actionsModuleOf } from '../module';

import type { EngineServerConfig } from '../../types';
import type { ActionsModule } from '../module';
import type { SSRRequest, SSRResponseHelpers } from '@plitzi/sdk-kernel/types';
import type { ActionDocument, ActionEntry, ElementInteraction } from '@plitzi/sdk-shared';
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

/** The `call` trigger step: what starts the action, who may, and what it takes — all on the step. */
const callTrigger = (params: Record<string, unknown> = {}, afterNode = 'compute') =>
  node('start', {
    type: 'trigger',
    action: 'call',
    params: { access: 'public', input: '{"amount":{"type":"number","required":true}}', ...params },
    afterNode
  });

const document = (overrides: Partial<ActionDocument> = {}): ActionDocument => ({
  name: 'Quote',
  output: { total: { type: 'number' } },
  nodes: {
    start: callTrigger(),
    compute: node('compute', { action: 'flow.output', params: { values: '{"total": {{ input.amount }}}' } })
  },
  ...overrides
});

const entry = (overrides: Partial<ActionDocument> = {}): ActionEntry => ({
  id: 'quote',
  document: document(overrides)
});

/** A raw response the streaming path can write into, recording the frames a caller would have received. */
const buildRaw = () => {
  const written: string[] = [];
  const head: Record<string, string> = {};
  const raw = {
    headersSent: false,
    statusCode: 200,
    setHeader: () => undefined,
    removeHeader: () => undefined,
    getHeaders: () => ({}),
    writeHead(status: number, headers?: Record<string, string | number | readonly string[]>) {
      this.statusCode = status;
      this.headersSent = true;
      Object.entries(headers ?? {}).forEach(([name, value]) => {
        head[name] = String(value);
      });

      return undefined;
    },
    write: (chunk: string) => {
      written.push(chunk);

      return undefined;
    },
    end: () => undefined
  };

  return { raw, written, head };
};

const buildRes = () => {
  const sent: { status: number; body: string; headers: Record<string, string | string[]> } = {
    status: 200,
    body: '',
    headers: {}
  };
  const res: SSRResponseHelpers = {
    status: 200,
    headers: {},
    setHeader: (name, value) => {
      sent.headers[name] = value;
    },
    removeHeader: () => undefined,
    setStatus: code => {
      sent.status = code;
    },
    send: body => {
      sent.body = typeof body === 'string' ? body : body.toString('utf-8');
    },
    write: () => undefined,
    end: () => undefined
  };

  return { res, sent };
};

/** Records how the handler asked, so the revision it passes can be asserted. */
const asked: { spaceId?: number; actionId?: string; at?: { environment: string; revision: number } }[] = [];

type Extra = Record<string, unknown> & { adapters?: { space?: Record<string, unknown>; [group: string]: unknown } };

/** A config whose space answers `action`, with whatever else a test adds — to the space, or beside it. */
const buildConfig = (action: ActionEntry | undefined, { adapters = {}, ...extra }: Extra = {}): EngineServerConfig => {
  const { space, ...groups } = adapters;

  return {
    adapters: {
      ...groups,
      space: {
        action: (spaceId: number, actionId: string, at?: { environment: string; revision: number }) => {
          asked.push({ spaceId, actionId, at });

          return Promise.resolve(action);
        },
        ...space
      }
    },
    ...extra
  } as unknown as EngineServerConfig;
};

const request = (
  body: unknown,
  authoring = false,
  user?: { id: number; permissions: string[]; confirming?: boolean },
  following = false
): SSRRequest =>
  ({
    method: 'POST',
    path: '/_action',
    body: JSON.stringify(body),
    query: {},
    headers: {},
    // A pinned revision, or — `following` — a domain that follows its environment (`revision: 0`).
    ctx: { spaceDeployment: { spaceId: 3, environment: 'production', revision: following ? 0 : 1, authoring }, user }
  }) as unknown as SSRRequest;

const call = async (
  config: EngineServerConfig,
  body: unknown,
  options: {
    module?: ActionsModule;
    authoring?: boolean;
    signal?: AbortSignal;
    lineage?: string[];
    headers?: Record<string, string>;
    user?: { id: number; permissions: string[]; confirming?: boolean };
    following?: boolean;
  } = {}
) => {
  const { res, sent } = buildRes();
  const { raw, written, head } = buildRaw();
  const module = options.module ?? actionsModuleOf({ lookups: { getAction: () => Promise.resolve(undefined) } });
  await handleActionCall({
    req: { ...request(body, options.authoring, options.user, options.following), headers: options.headers ?? {} },
    res,
    raw: raw,
    config,
    module,
    signal: options.signal ?? new AbortController().signal,
    callerId: 'ip:127.0.0.1',
    lineage: options.lineage ?? []
  });

  return { sent, written, head, payload: JSON.parse(sent.body || '{}') as Record<string, unknown>, module };
};

describe('handleActionCall', () => {
  // A page and the flows it calls ship together: a page published at revision 1 must call the action as it read
  // when it was published, not whatever the draft says now.
  it('reads the action as of the revision the page was published at', async () => {
    asked.length = 0;

    await call(buildConfig(entry()), { actionId: 'quote', input: { amount: 1 } });

    expect(asked[0]).toMatchObject({ actionId: 'quote', at: { environment: 'production', revision: 1 } });
  });

  // One run, one revision: on a domain that follows its environment, the revision is worked out once, as the call
  // arrives — the action it reads and the run it starts are the same revision, even when a publish lands between them.
  it('reads the action and runs it at one revision, worked out once, on a domain that follows its environment', async () => {
    asked.length = 0;
    let published = 4;
    const latestRevision = vi.fn(() => Promise.resolve(++published));
    const module = actionsModuleOf({ lookups: { getAction: () => Promise.resolve(undefined) } });
    const ran: unknown[] = [];
    const runAction = module.runAction;
    module.runAction = request => {
      ran.push(request.at);

      return runAction(request);
    };
    const { sent } = await call(
      buildConfig(entry(), { adapters: { space: { latestRevision } } }),
      { actionId: 'quote', input: { amount: 1 } },
      { module, following: true }
    );

    expect(sent.status).toBe(200);
    expect(latestRevision).toHaveBeenCalledOnce();
    expect(asked[0]?.at).toEqual({ environment: 'production', revision: 5 });
    expect(ran).toEqual([{ environment: 'production', revision: 5 }]);
  });

  it('runs the named action and answers its declared output', async () => {
    const { sent, payload } = await call(buildConfig(entry()), { actionId: 'quote', input: { amount: 42 } });

    expect(sent.status).toBe(200);
    expect(payload).toMatchObject({ status: 'completed', output: { total: 42 } });
    expect(sent.headers['Cache-Control']).toBe('no-store');
    expect(sent.headers['X-Plitzi-Run-Id']).toEqual(expect.any(String));
  });

  it('withholds the trace from a visitor and hands it to an authoring request', async () => {
    const visitor = await call(buildConfig(entry()), { actionId: 'quote', input: { amount: 1 } });
    expect(visitor.payload.trace).toBeUndefined();

    const author = await call(buildConfig(entry()), { actionId: 'quote', input: { amount: 1 } }, { authoring: true });
    expect(author.payload.trace).toHaveLength(1);
  });

  // The steps of an action anybody may start are anybody's to read: what the trace would tell them about the flow
  // they could learn by starting it. It is the one reading of `devMode` that does not depend on who is asking.
  it('hands a public action\u2019s trace to a visitor while the deployment is in dev mode', async () => {
    const { payload } = await call(buildConfig(entry(), { devMode: true }), {
      actionId: 'quote',
      input: { amount: 1 }
    });

    expect(payload.trace).toHaveLength(1);
    expect(payload.steps).toHaveLength(1);
  });

  // An address the deployment asks to confirm, not confirmed: refused as such, never `unauthenticated` (a sign-out).
  it('refuses an account whose address the deployment asks to confirm, saying so, until it is confirmed', async () => {
    const gated = (params: Record<string, string>) =>
      buildConfig(
        entry({
          nodes: {
            start: callTrigger(params),
            compute: node('compute', { action: 'flow.output', params: { values: '{"total": 1}' } })
          }
        })
      );
    const quote = { actionId: 'quote', input: { amount: 1 } };
    const confirming = { user: { id: 7, permissions: ['space.write'], confirming: true } };
    const triggers: Record<string, string>[] = [{ access: 'session' }, { access: 'role', permissions: 'space.write' }];
    for (const params of triggers) {
      const { sent, payload } = await call(gated(params), quote, confirming);
      expect([sent.status, payload.reason, payload.error]).toEqual([
        403,
        'unverified',
        expect.stringContaining('Confirm your email')
      ]);
    }

    expect((await call(gated({ access: 'public' }), quote, confirming)).sent.status).toBe(200);
    expect((await call(gated({ access: 'session' }), quote, { user: { id: 7, permissions: [] } })).sent.status).toBe(
      200
    );
  });

  /**
   * The other half, and the reason the trace is gated on the ACTION rather than on the server's mode.
   *
   * A flow behind a session is refused before its first step, so an anonymous caller of one gets no answer, no
   * steps and no run to read — in dev mode exactly as in production. This pins that: a dev server is still a
   * server somebody can post to.
   */
  it('tells an anonymous caller of a session-gated action nothing about it, dev mode or not', async () => {
    const gated = entry({
      nodes: {
        start: callTrigger({ access: 'session' }),
        compute: node('compute', { action: 'flow.output', params: { values: '{"total": 1}' } })
      }
    });

    const { sent, payload } = await call(buildConfig(gated, { devMode: true }), {
      actionId: 'quote',
      input: { amount: 1 }
    });

    // 401 and not 403: "sign in again" is what this refusal means, and it is the one a page can act on — the
    // client reports it to auth, which renews the session or ends it there and then. It says no more than the 403
    // did about the flow behind it.
    expect(sent.status).toBe(401);
    expect(payload.reason).toBe('unauthenticated');
    expect(payload.trace).toBeUndefined();
    expect(payload.output).toBeUndefined();
  });

  /**
   * The outline answers a different question from the trace: not what the flow read, only what it did.
   *
   * A space that switched dev tools on for its published site has asked for its own flows to be debuggable there,
   * and this is what that buys — the steps, their order and where one broke. What each step was given and returned
   * is not part of it, on that site or any other.
   */
  it('hands the step outline to a visitor of a space that switched dev tools on', async () => {
    const config = buildConfig(entry(), {
      adapters: { space: { document: () => Promise.resolve({ schema: { settings: { debugMode: true } } }) } }
    });

    const { payload } = await call(config, { actionId: 'quote', input: { amount: 1 } });

    expect(payload.steps).toHaveLength(1);
    expect(payload.trace).toBeUndefined();
  });

  /** Nobody authorized this page, so it is told nothing about the flow behind the answer. */
  it('withholds the outline from a visitor of a space that never asked for dev tools', async () => {
    const config = buildConfig(entry(), {
      adapters: { space: { document: () => Promise.resolve({ schema: { settings: {} } }) } }
    });

    const { payload } = await call(config, { actionId: 'quote', input: { amount: 1 } });

    expect(payload.steps).toBeUndefined();
    expect(payload.output).toEqual({ total: 1 });
  });

  /** A run that died on its deadline is the one somebody is most likely to be debugging, and the failure used to
   *  carry nothing at all about how far it got. */
  it('tells a debugger which step a dead run was on when it stopped', async () => {
    const stuck: FunctionTask<Record<string, never>> = {
      namespace: 'test',
      action: 'stuck',
      title: 'Never returns',
      params: {},
      run: () => new Promise(() => undefined)
    };
    const module = actionsModuleOf({
      lookups: { getAction: () => Promise.resolve(undefined) },
      functions: tasksOf(stuck)
    });
    const hanging = entry({
      limits: { timeoutMs: 40 },
      nodes: {
        start: callTrigger({}, 'hang'),
        hang: node('hang', { action: 'test.stuck', afterNode: 'compute' }),
        compute: node('compute', { action: 'flow.output', params: { values: '{"total": 1}' } })
      }
    });

    const { sent, payload } = await call(
      buildConfig(hanging, { devMode: true }),
      { actionId: 'quote', input: { amount: 1 } },
      { module }
    );

    expect(sent.status).toBe(504);
    expect(payload.reason).toBe('timeout');
    expect((payload.steps as { id: string; status: string }[]).map(step => [step.id, step.status])).toEqual([
      ['hang', 'failed']
    ]);
  });

  // Its code has nowhere to run: kept for later as the caller's, answered 202 with what reads it back — not started
  // and failed half-way.
  it('keeps a call whose code has no runner answering, to run once one does', async () => {
    const queue = createMemoryJobQueue();
    // A deployment that lists its spaces' actions is one with a queue.
    const built = actionsModuleOf({
      lookups: { getAction: () => Promise.resolve(undefined), listActions: () => Promise.resolve([]) },
      jobs: { queue, workers: 0, produce: false }
    });
    const module: ActionsModule = { ...built, codeAway: () => Promise.resolve(true) };

    const { sent, payload } = await call(
      buildConfig(entry()),
      { actionId: 'quote', input: { amount: 3 }, idempotencyKey: 'k-1' },
      { module }
    );
    const ticket = typeof payload.ticket === 'string' ? payload.ticket : '';
    const jobId = typeof payload.jobId === 'string' ? payload.jobId : '';

    expect(sent.status).toBe(202);
    expect(payload.status).toBe('queued');
    expect(await readKeptCall(queue, 3, jobId, ticket)).toMatchObject({ status: 'queued' });
    expect((await queue.getJob([3], jobId))?.target).toMatchObject({
      kind: 'action',
      name: 'quote',
      trigger: 'call',
      callerId: 'ip:127.0.0.1',
      idempotencyKey: 'k-1',
      at: { environment: 'production', revision: 1 }
    });
  });

  // A tester verified a render action no page used yet by importing its function into a probe of its own: a
  // development server runs it the way a page's render does, its real fetch, hosts and limits — nowhere else.
  it('runs a render action the way a render does on a development server, and refuses it anywhere else', async () => {
    const rendered = entry({
      nodes: {
        start: node('start', { type: 'trigger', action: 'render', params: { access: 'public' }, afterNode: 'compute' }),
        compute: node('compute', { action: 'flow.output', params: { values: '{"total": 7}' } })
      }
    });

    const developing = await call(buildConfig(rendered, { devMode: true }), { actionId: 'quote', trigger: 'render' });
    expect(developing.sent.status).toBe(200);
    expect(developing.payload).toMatchObject({ status: 'completed', output: { total: 7 } });

    const deployed = await call(buildConfig(rendered), { actionId: 'quote', trigger: 'render' });
    expect(deployed.sent.status).toBe(403);
    expect(deployed.payload.error).toContain('development server alone');

    const called = await call(buildConfig(rendered, { devMode: true }), { actionId: 'quote' });
    expect(called.sent.status).not.toBe(200);
  });

  it('answers 404 for an action this space does not have', async () => {
    const { sent, payload } = await call(buildConfig(undefined), { actionId: 'missing' });

    expect(sent.status).toBe(404);
    expect(payload.reason).toBe('not_found');
  });

  // A plan's runs for the period spent is a paywall: 402, the caller is allowed and the plan is what is not — and the
  // refusal names what has more, so a page can say it instead of a generic failure.
  it('answers 402 when its plan’s runs for the period are spent, saying which plan has more', async () => {
    const module = actionsModuleOf({
      lookups: { getAction: () => Promise.resolve(undefined) },
      admitRun: () => Promise.resolve('This space has used the 75,000 action runs its Site plan includes')
    });

    const { sent, payload } = await call(buildConfig(entry()), { actionId: 'quote', input: { amount: 1 } }, { module });

    expect(sent.status).toBe(402);
    expect(payload.reason).toBe('quota');
    expect(JSON.stringify(payload)).toContain('used the 75,000 action runs its Site plan includes');
  });

  it('answers 422 when a required input is missing', async () => {
    const { sent, payload } = await call(buildConfig(entry()), { actionId: 'quote', input: {} });

    expect(sent.status).toBe(422);
    expect(payload.reason).toBe('invalid_input');
  });

  /**
   * The two halves of "not you", kept apart because they ask different things of the caller.
   *
   * A visitor who is signed in and short a permission has nothing to renew, so telling their session it expired
   * would sign them out over a permission they were never going to have. One who is not signed in at all has
   * exactly that to do.
   */
  it('answers 403 when a signed-in caller lacks the declared permissions', async () => {
    const config = buildConfig(
      entry({
        nodes: {
          start: callTrigger({ access: 'role', permissions: 'space.write' }),
          compute: node('compute', { action: 'flow.output', params: { values: '{"total": 1}' } })
        }
      })
    );

    const { sent, payload } = await call(
      config,
      { actionId: 'quote', input: { amount: 1 } },
      { user: { id: 7, permissions: ['space.read'] } }
    );

    expect(sent.status).toBe(403);
    expect(payload.reason).toBe('forbidden');
  });

  it('answers 401 when nobody is signed in at all', async () => {
    const config = buildConfig(
      entry({
        nodes: {
          start: callTrigger({ access: 'role', permissions: 'space.write' }),
          compute: node('compute', { action: 'flow.output', params: { values: '{"total": 1}' } })
        }
      })
    );

    const { sent, payload } = await call(config, { actionId: 'quote', input: { amount: 1 } });

    expect(sent.status).toBe(401);
    expect(payload.reason).toBe('unauthenticated');
  });

  it('answers 508 when the lineage already names the action', async () => {
    const { sent, payload } = await call(
      buildConfig(entry()),
      { actionId: 'quote', input: { amount: 1 } },
      { lineage: ['quote'] }
    );

    expect(sent.status).toBe(508);
    expect(payload.reason).toBe('recursion');
  });

  it('answers a second identical call while the first is still going with that run, never running it twice', async () => {
    // The step parks until the test releases it, so the first run is provably still holding its key when the
    // second arrives — which is the only state single-flight is about.
    let release: () => void = () => undefined;
    const parked = new Promise<void>(resolve => {
      release = resolve;
    });
    const slow = {
      namespace: 'test',
      action: 'hang',
      title: 'Hang',
      params: {},
      run: () => parked.then(() => ({}))
    };
    const module = actionsModuleOf({
      lookups: { getAction: () => Promise.resolve(undefined) },
      functions: tasksOf(slow)
    });
    const config = buildConfig(
      entry({
        nodes: {
          start: callTrigger({}, 'hang'),
          hang: node('hang', { action: 'test.hang' })
        }
      })
    );
    const body = { actionId: 'quote', input: { amount: 1 } };

    const first = call(config, body, { module });
    await new Promise(resolve => setTimeout(resolve, 0));

    // The room loaded at two widths called playback-start twice at once, and the second was refused with a
    // 409 — a console error on a page that did nothing wrong. Now it waits for the run going and is answered by it.
    const second = call(config, body, { module });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(module.guards.active()).toBe(1);

    release();
    const [firstAnswer, secondAnswer] = await Promise.all([first, second]);
    expect(secondAnswer.sent.status).toBe(200);
    expect(secondAnswer.payload).toMatchObject({ runId: firstAnswer.payload.runId, status: 'completed', joined: true });
    expect(module.guards.active()).toBe(0);
  });

  it('releases the single-flight key once the run ends', async () => {
    const config = buildConfig(entry());
    const module = actionsModuleOf({ lookups: { getAction: () => Promise.resolve(undefined) } });
    const body = { actionId: 'quote', input: { amount: 5 } };

    await call(config, body, { module });
    const second = await call(config, body, { module });

    expect(second.sent.status).toBe(200);
    expect(module.guards.active()).toBe(0);
  });

  it('meters one run, before it executes', async () => {
    const meter = vi.fn();
    const config = buildConfig(entry(), { adapters: { metering: { meter } } });

    await call(config, { actionId: 'quote', input: { amount: 1 } });

    expect(meter).toHaveBeenCalledTimes(1);
    expect(meter).toHaveBeenCalledWith(expect.objectContaining({ kind: 'server_action', cached: false, spaceId: 3 }));
  });

  it('does not meter a run it refused', async () => {
    const meter = vi.fn();
    const config = buildConfig(entry(), { adapters: { metering: { meter } } });

    await call(config, { actionId: 'quote', input: {} });

    expect(meter).not.toHaveBeenCalled();
  });
});

describe('handleActionCall (streaming)', () => {
  // Lowercase, as Node normalizes every inbound header name — reading `Accept` here would pass a test the real
  // request could never satisfy.
  const streaming = { accept: 'text/event-stream' };

  const frames = (written: string[]) =>
    written
      .join('')
      .split('\n\n')
      .filter(Boolean)
      .map(block => {
        const event = /event: (\w+)/.exec(block)?.[1];
        const data = /data: (.*)/.exec(block)?.[1];

        return { event, data: data ? (JSON.parse(data) as Record<string, unknown>) : undefined };
      })
      .filter(frame => frame.event);

  it('reports each step as it settles, then the result', async () => {
    const { written } = await call(
      buildConfig(entry()),
      { actionId: 'quote', input: { amount: 7 } },
      { headers: streaming }
    );

    const sent = frames(written);
    expect(sent.map(frame => frame.event)).toEqual(['node', 'done']);
    expect(sent[1].data).toMatchObject({ status: 'completed', output: { total: 7 } });
  });

  /**
   * A streaming step returns the moment the stream OPENS — that is what makes it a stream — so anything it learns
   * from a frame arrives after the flow has already carried on. The head is the only place the caller can read
   * the run id in time to cancel the run it just started.
   */
  it('names the run on the response head, where a caller can still act on it', async () => {
    const { head, written } = await call(
      buildConfig(entry()),
      { actionId: 'quote', input: { amount: 7 } },
      { headers: streaming }
    );

    const done = /data: (.*)/.exec(written.join('').split('event: done')[1] ?? '')?.[1];

    expect(head['X-Plitzi-Run-Id'], 'a streaming run could not be cancelled by the page that started it').toBeTruthy();
    expect((JSON.parse(done ?? '{}') as { runId?: string }).runId).toBe(head['X-Plitzi-Run-Id']);
  });

  it('tells a hand-rolled EventSource to wait a day before reconnecting', async () => {
    // EventSource reconnects when a stream ENDS, success included — which without this is a run that restarts
    // itself forever. Our own client reads the stream with fetch and never reconnects at all.
    const { written } = await call(
      buildConfig(entry()),
      { actionId: 'quote', input: { amount: 1 } },
      { headers: streaming }
    );

    expect(written.join('')).toContain('retry: 86400000');
  });

  it('sends a failure as a frame, since the status line is long gone', async () => {
    const failing = entry({
      nodes: {
        start: callTrigger({}, 'boom'),
        boom: node('boom', { action: 'flow.fail', params: { message: 'nope' } })
      }
    });

    const { written } = await call(
      buildConfig(failing),
      { actionId: 'quote', input: { amount: 1 } },
      { headers: streaming }
    );

    const sent = frames(written);
    expect(sent.at(-1)?.event).toBe('done');
    expect(sent.at(-1)?.data).toMatchObject({ status: 'failed' });
  });

  /**
   * A step's params are resolved as the browser resolves them: any template syntax runs — an object literal, a
   * condition — and a value keeps its own type. The server used to resolve only what looked like a plain name, and an
   * output written as an object reached the output step as its template text.
   */
  it('resolves an output written as an object, keeping each value’s type', async () => {
    const objectOutput = entry({
      output: { code: { type: 'text' }, long: { type: 'boolean' } },
      nodes: {
        start: callTrigger({ input: '{"code":{"type":"text","required":true}}' }, 'compute'),
        compute: node('compute', {
          action: 'flow.output',
          params: { values: '{{ { "code": input.code, "long": input.code|length > 3 }|json_encode }}' }
        })
      }
    });

    const { payload } = await call(buildConfig(objectOutput), { actionId: 'quote', input: { code: '0012' } });

    expect(payload).toMatchObject({ status: 'completed', output: { code: '0012', long: true } });
  });

  /**
   * A failure's message leaves the server only when a step wrote it for the caller: any other can carry a query, a URL
   * or a credential's name, and a page is shown to anybody.
   */
  describe('why a run failed', () => {
    const failing = (params: Record<string, unknown>) =>
      entry({
        nodes: {
          start: callTrigger({}, 'boom'),
          boom: node('boom', { action: 'flow.fail', params })
        }
      });

    it('tells the caller the reason a step refused with', async () => {
      const { sent, payload } = await call(buildConfig(failing({ message: 'That name is taken', tellCaller: true })), {
        actionId: 'quote',
        input: { amount: 1 }
      });

      expect(sent.status).toBe(200);
      expect(payload).toMatchObject({ status: 'failed', error: 'That name is taken' });
    });

    it('keeps any other failure to itself', async () => {
      const { payload } = await call(buildConfig(failing({ message: 'SELECT * FROM users failed' })), {
        actionId: 'quote',
        input: { amount: 1 }
      });

      expect(payload.status).toBe('failed');
      expect(payload.error).toBeUndefined();
    });

    it('sends the reason in the last frame of a stream too', async () => {
      const { written } = await call(
        buildConfig(failing({ message: 'That name is taken', tellCaller: 'true' })),
        { actionId: 'quote', input: { amount: 1 } },
        { headers: streaming }
      );

      expect(frames(written).at(-1)?.data).toMatchObject({ status: 'failed', error: 'That name is taken' });
    });
  });

  it('carries what a step emitted while it ran', async () => {
    const emitting = {
      namespace: 'test',
      action: 'progress',
      title: 'Progress',
      params: {},
      run: (_params: Record<string, unknown>, ctx: { emit: (chunk: unknown) => void }) => {
        ctx.emit({ step: 1 });
        ctx.emit({ step: 2 });

        return {};
      }
    };
    const module = actionsModuleOf({
      lookups: { getAction: () => Promise.resolve(undefined) },
      functions: tasksOf(emitting)
    });
    const config = buildConfig(
      entry({
        nodes: {
          start: callTrigger({}, 'p'),
          p: node('p', { action: 'test.progress' })
        }
      })
    );

    const { written } = await call(config, { actionId: 'quote', input: { amount: 1 } }, { module, headers: streaming });

    const data = frames(written).filter(frame => frame.event === 'data');
    expect(data.map(frame => (frame.data as { chunk: { step: number } }).chunk.step)).toEqual([1, 2]);
  });

  it('answers a refusal with a status code, not a stream', async () => {
    // Nothing has been written yet at that point, so the caller still gets a code it can act on.
    const { sent, written } = await call(
      buildConfig(entry()),
      { actionId: 'quote', input: {} },
      { headers: streaming }
    );

    expect(sent.status).toBe(422);
    expect(written).toEqual([]);
  });
});
