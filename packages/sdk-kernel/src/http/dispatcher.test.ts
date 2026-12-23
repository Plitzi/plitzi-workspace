import { afterEach, describe, expect, it, vi } from 'vitest';

import { makeHandler } from './dispatcher';
import { serverLog } from '../log/serverLog';

import type { RawResponse } from './buildResponseHelpers';
import type { BuildContext } from './dispatcher';
import type { BaseContext, Stage } from './types';
import type { LogLevel, ServerLogEvent, ServerRequestLogEvent } from '../types';
import type { IncomingMessage } from 'node:http';

const fakeRequest = (url: string, method = 'GET'): IncomingMessage =>
  ({ url, method, headers: { host: 'example.test' }, socket: {}, once: () => undefined }) as unknown as IncomingMessage;

// A request as it arrives through the proxy chain: forwarding headers plus the socket peer underneath them.
const fakeClientRequest = (headers: Record<string, string>, remoteAddress?: string): IncomingMessage =>
  ({
    url: '/',
    method: 'GET',
    headers: { host: 'example.test', ...headers },
    socket: { remoteAddress },
    // The dispatcher listens for the peer hanging up, so a fake request has to be able to carry a listener.
    once: () => undefined
  }) as unknown as IncomingMessage;

const fakeResponse = (): RawResponse => ({
  headersSent: false,
  statusCode: 200,
  setHeader: () => undefined,
  removeHeader: () => undefined,
  getHeaders: () => ({}),
  writeHead(status: number) {
    this.statusCode = status;
    this.headersSent = true;

    return undefined;
  },
  write: () => undefined,
  end: () => undefined
});

// Drives one request through the dispatcher with the given stages and returns what the logger saw.
const run = async (
  raw: IncomingMessage,
  stages: Stage[],
  rawRes: RawResponse = fakeResponse(),
  logLevel: LogLevel = 'info'
) => {
  const events: ServerLogEvent[] = [];
  const config = { adapters: {}, logLevel, logger: (event: ServerLogEvent) => events.push(event) };
  const buildContext: BuildContext<BaseContext> = (rawReq, res, req, helpers) => ({
    raw: rawReq,
    rawRes: res,
    req,
    res: helpers,
    config,
    port: 0
  });

  makeHandler('SSR', buildContext, stages)(raw, rawRes);
  await new Promise(resolve => setTimeout(resolve, 0));

  return events;
};

const blowsUp: Stage = () => {
  throw new Error('render blew up');
};

afterEach(() => {
  vi.restoreAllMocks();
});

const answer = (status: number): Stage => {
  return ctx => {
    ctx.res.setStatus(status);
    ctx.res.end();

    return true;
  };
};

// The dispatcher only ever emits request events; narrowing here keeps every assertion typed against that shape.
const firstRequest = (events: ServerLogEvent[]): ServerRequestLogEvent => {
  const [event] = events;
  if (event.kind !== 'request') {
    throw new Error(`expected a request event, got ${event.kind}`);
  }

  return event;
};

/** A response that can report the two things a disconnect is told apart by. */
const closableResponse = () => {
  const listeners: (() => void)[] = [];
  const response = {
    ...fakeResponse(),
    writableFinished: false,
    once: (_event: 'close', listener: () => void) => listeners.push(listener)
  } as RawResponse & { writableFinished: boolean };

  return { response, close: () => listeners.forEach(listener => listener()) };
};

/**
 * Which event means "the caller left".
 *
 * It was read off the REQUEST, and `IncomingMessage` emits `close` the moment its body has been read — so every
 * POST cancelled itself milliseconds in, and the only reason actions kept working is that the listeners watching
 * for it were attached after the event had already gone by.
 */
describe('dispatcher cancellation', () => {
  const signalOf = async (rawRes: RawResponse) => {
    let seen: AbortSignal | undefined;
    const capture: Stage = ctx => {
      seen = ctx.signal;
      ctx.res.end();

      return true;
    };

    await run(fakeRequest('/', 'POST'), [capture], rawRes);

    return seen;
  };

  it('is not triggered by a request whose body has been read', async () => {
    const { response } = closableResponse();

    expect((await signalOf(response))?.aborted).toBe(false);
  });

  it('leaves the signal alone for a response that closed after being sent', async () => {
    const { response, close } = closableResponse();
    const signal = await signalOf(response);
    response.writableFinished = true;

    close();

    expect(signal?.aborted).toBe(false);
  });

  it('aborts when the response closes before it was finished', async () => {
    const { response, close } = closableResponse();
    const signal = await signalOf(response);

    close();

    expect(signal?.aborted, 'a caller that hung up did not stop the work').toBe(true);
  });
});

describe('dispatcher request log', () => {
  it('leaves a probe answered to debug, and says one refused or failing', async () => {
    const answered = await run(fakeRequest('/_stats'), [answer(200)]);
    const health = await run(fakeRequest('/health'), [answer(200)]);
    const refused = await run(fakeRequest('/_stats'), [answer(401)]);
    const failing = await run(fakeRequest('/health'), [answer(503)]);
    const atDebug = await run(fakeRequest('/_stats'), [answer(200)], fakeResponse(), 'debug');

    expect([answered.length, health.length, atDebug.length]).toEqual([0, 0, 1]);
    expect(firstRequest(refused)).toMatchObject({ path: '/_stats', status: 401 });
    expect(firstRequest(failing)).toMatchObject({ path: '/health', status: 503, ok: false });
  });

  it('logs the request the answering stage served', async () => {
    const events = await run(fakeRequest('/pricing'), [answer(200)]);

    expect(events).toHaveLength(1);
    expect(firstRequest(events)).toMatchObject({
      server: 'SSR',
      method: 'GET',
      path: '/pricing',
      status: 200,
      ok: true
    });
    expect(firstRequest(events).durationMs).toBeGreaterThanOrEqual(0);
  });

  it('keeps query keys but drops their values, which may carry personal data', async () => {
    const events = await run(fakeRequest('/search?email=ada@example.com&page=2'), [answer(200)]);

    expect(firstRequest(events).path).toBe('/search?email&page');
  });

  // A 4xx is an answer, not a fault. Flagging them as errors buried the ones that mean something under Chrome
  // probing /.well-known on every devtools open and under every signed-out visitor; the status is on the line
  // either way, so nothing is hidden by saying the server did not go wrong.
  it('does not call a 4xx answer an error', async () => {
    const notFound = await run(fakeRequest('/missing'), [answer(404)]);

    expect(firstRequest(notFound)).toMatchObject({ status: 404, ok: true });

    const unauthorized = await run(fakeRequest('/private'), [answer(401)]);

    expect(firstRequest(unauthorized)).toMatchObject({ status: 401, ok: true });
  });

  it('marks a 5xx answer as not ok', async () => {
    const events = await run(fakeRequest('/broken'), [answer(503)]);

    expect(firstRequest(events)).toMatchObject({ status: 503, ok: false });
  });

  it('logs only the requests that failed at the production level', async () => {
    const served = await run(fakeRequest('/pricing'), [answer(200)], fakeResponse(), 'error');
    const broken = await run(fakeRequest('/broken'), [answer(503)], fakeResponse(), 'error');

    expect(served).toHaveLength(0);
    expect(firstRequest(broken).status).toBe(503);
  });

  it('reports the operation a stage recorded', async () => {
    const stage: Stage = ctx => {
      ctx.operation = 'initialize';
      ctx.res.end();

      return true;
    };
    const events = await run(fakeRequest('/', 'POST'), [stage]);

    expect(firstRequest(events).operation).toBe('initialize');
  });

  it('logs a request whose stage threw, with the error message', async () => {
    const error = vi.spyOn(serverLog, 'error').mockImplementation(() => {});
    const events = await run(fakeRequest('/boom'), [blowsUp]);

    expect(firstRequest(events)).toMatchObject({ path: '/boom', ok: false, error: 'render blew up' });
    expect(error).toHaveBeenCalledWith(
      'SSR',
      expect.stringMatching(/^Unhandled error \(reference [0-9a-f]{8}\)$/u),
      expect.objectContaining({ message: 'render blew up' })
    );
  });

  it('logs a request no stage answered', async () => {
    const events = await run(fakeRequest('/nothing'), [() => false]);

    expect(events).toHaveLength(1);
    expect(firstRequest(events).path).toBe('/nothing');
  });
});

describe('dispatcher client IP', () => {
  it('trusts the edge over the headers behind it', async () => {
    const raw = fakeClientRequest(
      { 'cf-connecting-ip': '203.0.113.7', 'x-real-ip': '10.0.0.5', 'x-forwarded-for': '10.0.0.9' },
      '10.42.0.1'
    );
    const events = await run(raw, [answer(200)]);

    expect(firstRequest(events).clientIp).toBe('203.0.113.7');
  });

  /**
   * The head of the chain is whatever the client wrote: one visitor, writing four addresses there, was four people who
   * reported a salon — and hid it. The entry the deployment's own proxy added is the last one that is not a proxy of its.
   */
  it('takes from x-forwarded-for what the deployment’s proxy saw, never what the client wrote at its head', async () => {
    const forged = fakeClientRequest({ 'x-forwarded-for': '198.51.100.66, 203.0.113.7' }, '10.42.0.1');
    const twoHops = fakeClientRequest({ 'x-forwarded-for': '198.51.100.66, 203.0.113.7, 10.0.0.2' }, '127.0.0.1');

    expect(firstRequest(await run(forged, [answer(200)])).clientIp).toBe('203.0.113.7');
    expect(firstRequest(await run(twoHops, [answer(200)])).clientIp).toBe('203.0.113.7');
  });

  // A server reached straight from the internet has no proxy in front: whatever headers a client sends are its own.
  it('believes no forwarded header from a peer that is no proxy of the deployment’s own network', async () => {
    const raw = fakeClientRequest(
      { 'cf-connecting-ip': '203.0.113.7', 'x-real-ip': '203.0.113.8', 'x-forwarded-for': '203.0.113.9' },
      '198.51.100.4'
    );

    expect(firstRequest(await run(raw, [answer(200)])).clientIp).toBe('198.51.100.4');
  });

  it('falls back to the socket peer, in its plain IPv4 form', async () => {
    const events = await run(fakeClientRequest({}, '::ffff:203.0.113.7'), [answer(200)]);

    expect(firstRequest(events).clientIp).toBe('203.0.113.7');
  });

  it('keeps an IPv6 peer intact', async () => {
    const events = await run(fakeClientRequest({}, '2001:db8::1'), [answer(200)]);

    expect(firstRequest(events).clientIp).toBe('2001:db8::1');
  });

  it('omits the field when nothing identifies the peer', async () => {
    const events = await run(fakeClientRequest({}), [answer(200)]);

    expect(firstRequest(events).clientIp).toBeUndefined();
  });

  it('reports the client of a request whose stage threw', async () => {
    vi.spyOn(serverLog, 'error').mockImplementation(() => {});
    const events = await run(fakeClientRequest({ 'cf-connecting-ip': '203.0.113.7' }, '10.42.0.1'), [blowsUp]);

    expect(firstRequest(events).clientIp).toBe('203.0.113.7');
  });
});

// One trace for a run: a request is a span of its caller's trace, answers with it, and every line it logs names it.
describe('a request in a trace', () => {
  const CALLER = '4bf92f3577b34da6a3ce929d0e0e4736';

  it('answers as a span of the caller’s trace, and its line and the lines said meanwhile name it', async () => {
    const headers: Record<string, string> = {};
    const rawRes = { ...fakeResponse(), setHeader: (name: string, value: string) => (headers[name] = value) };
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: string) => said.push(line));
    const speaks: Stage = ctx => {
      serverLog.info('Actions', 'ran a flow');
      ctx.res.setStatus(200);
      ctx.res.end();

      return true;
    };

    const events = await run(fakeClientRequest({ traceparent: `00-${CALLER}-00f067aa0ba902b7-01` }), [speaks], rawRes);

    expect(headers.traceparent).toMatch(new RegExp(`^00-${CALLER}-[0-9a-f]{16}-01$`));
    expect(headers.traceparent).not.toContain('00f067aa0ba902b7');
    expect(events[0]).toMatchObject({ kind: 'request', traceId: CALLER });
    expect(said.some(line => line.includes('ran a flow') && line.endsWith(`trace=${CALLER}`))).toBe(true);
  });

  it('starts a trace of its own when its caller sent none', async () => {
    const headers: Record<string, string> = {};
    const rawRes = { ...fakeResponse(), setHeader: (name: string, value: string) => (headers[name] = value) };
    const events = await run(fakeRequest('/'), [answer(200)], rawRes);

    expect(headers.traceparent).toMatch(/^00-[0-9a-f]{32}-[0-9a-f]{16}-01$/);
    expect(events[0]).toMatchObject({ traceId: headers.traceparent.split('-')[1] });
  });
});
