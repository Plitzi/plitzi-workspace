import { actionsModuleOf } from '../../module';
import { handleActionCall } from '../callHandler';

import type { EngineServerConfig } from '../../../types';
import type { ActionsModule } from '../../module';
import type { SSRRequest, SSRResponseHelpers, SSRSpaceDeployment } from '@plitzi/sdk-kernel/types';
import type { ActionDocument, ActionEntry, ElementInteraction } from '@plitzi/sdk-shared';

export const node = (id: string, overrides: Partial<ElementInteraction> = {}): ElementInteraction => ({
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
export const callTrigger = (params: Record<string, unknown> = {}, afterNode = 'compute') =>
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

export const entry = (overrides: Partial<ActionDocument> = {}): ActionEntry => ({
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
export const asked: { spaceId?: number; actionId?: string; at?: { environment: string; revision: number } }[] = [];

type Extra = Record<string, unknown> & { adapters?: { space?: Record<string, unknown>; [group: string]: unknown } };

/** A config whose space answers `action`, with whatever else a test adds — to the space, or beside it. */
export const buildConfig = (
  action: ActionEntry | undefined,
  { adapters = {}, ...extra }: Extra = {}
): EngineServerConfig => {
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

export const call = async (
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
    deployment?: SSRSpaceDeployment;
  } = {}
) => {
  const { res, sent } = buildRes();
  const { raw, written, head } = buildRaw();
  const module = options.module ?? actionsModuleOf({ lookups: { getAction: () => Promise.resolve(undefined) } });
  const asking = request(body, options.authoring, options.user, options.following);
  await handleActionCall({
    req: {
      ...asking,
      headers: options.headers ?? {},
      ctx: { ...asking.ctx, spaceDeployment: options.deployment ?? asking.ctx.spaceDeployment }
    },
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
