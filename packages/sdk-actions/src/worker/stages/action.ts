import { versionServed } from '@plitzi/sdk-kernel/deployment';
import { clientIp, readRawBody } from '@plitzi/sdk-kernel/http';

import { connectorLookupsOf } from '../../engine/configSeam';
import { handleAction } from '../../engine/connectorWrite';
import { handleActionCall, handleActionCancel, handleActionCatalog, handleActionWebhook } from '../../engine/module';

import type { ActionsModule } from '../../engine/module';
import type { EngineServerConfig } from '../../types';
import type { BaseContext, Stage } from '@plitzi/sdk-kernel/http';
import type { SSRRequest } from '@plitzi/sdk-kernel/types';

const LINEAGE_HEADER = 'x-plitzi-action-lineage';

const safeParse = (body: string): unknown => {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return undefined;
  }
};

/**
 * Who is asking, for the single-flight key and for cancellation ownership.
 *
 * A signed-in visitor is themselves; anyone else is their address. The address is a coarse identity — a shared
 * NAT makes two visitors look like one, which single-flight would read as a duplicate — so it is only ever used
 * for a `public` action, and the derived key also folds in the input: two people submitting different forms do
 * not collide.
 */
export const callerIdOf = (ctx: BaseContext, req: SSRRequest): string =>
  req.ctx.user ? `user:${req.ctx.user.id}` : `ip:${clientIp(ctx.raw, req)}`;

const lineageOf = (req: SSRRequest): string[] => {
  const raw = req.headers[LINEAGE_HEADER];
  const value = Array.isArray(raw) ? raw.join(',') : (raw ?? '');

  return value
    .split(',')
    .map(entry => entry.trim())
    .filter(Boolean);
};

/**
 * The action endpoint: server-driven provider writes, and server actions.
 *
 * Two addressing modes on one path, because both are "the browser asks the server to change something, naming it
 * rather than addressing it". An element-addressed body reaches a connector's declared write; an action-addressed
 * one runs a stored flow. Each mode is inert unless its own half of the config is present, so a deployment that
 * configures neither has no endpoint at all — and guessing what an unconfigured one should do would be the whole
 * vulnerability.
 */
/** `/_action`, its catalog, webhooks and cancels, and a connector's writes: over the engine's own configuration. */
export const createActionStage =
  (config: EngineServerConfig, actions: ActionsModule | undefined): Stage<BaseContext> =>
  async ctx => {
    const { req } = ctx;
    const actionPath = config.action?.path ?? '/_action';
    const connectors = connectorLookupsOf(config.adapters.space);
    if (!connectors && !actions) {
      return false;
    }

    // Behind the auth middleware like the rest of this stage, so the catalog is never anonymous: it names what this
    // deployment can do server-side, which is not a visitor's business.
    if (actions && req.method === 'GET' && req.path === `${actionPath}/catalog`) {
      ctx.operation = 'action:catalog';
      if (!req.ctx.user) {
        ctx.res.setStatus(401);
        ctx.res.send('');

        return true;
      }

      const spaceId = req.ctx.spaceDeployment?.spaceId;
      await handleActionCatalog({
        res: ctx.res,
        module: actions,
        ...(typeof spaceId === 'number' ? { spaceId, at: versionServed(req.ctx.spaceDeployment) } : {})
      });

      return true;
    }

    // Public by construction — no session, and gated on its own signature instead. It reads the RAW body because a
    // signature covers bytes, so nothing may parse or re-serialize it on the way in.
    if (actions && req.method === 'POST' && req.path.startsWith(`${actionPath}/hook/`)) {
      ctx.operation = 'action:webhook';
      req.body = await readRawBody(ctx.raw);
      await handleActionWebhook({
        req,
        res: ctx.res,
        config,
        module: actions,
        signal: ctx.signal,
        actionId: req.path.slice(`${actionPath}/hook/`.length),
        callerId: `ip:${clientIp(ctx.raw, req)}`,
        lineage: lineageOf(req)
      });

      return true;
    }

    if (actions && req.method === 'DELETE' && req.path.startsWith(`${actionPath}/run/`)) {
      ctx.operation = 'action:cancel';
      await handleActionCancel({
        res: ctx.res,
        module: actions,
        runId: req.path.slice(`${actionPath}/run/`.length),
        callerId: callerIdOf(ctx, req)
      });

      return true;
    }

    if (req.method !== 'POST' || req.path !== actionPath) {
      return false;
    }

    req.body = await readRawBody(ctx.raw);
    const body: unknown = req.body ? safeParse(req.body) : undefined;
    const addressesAction = body !== undefined && typeof body === 'object' && body !== null && 'actionId' in body;

    if (addressesAction && actions) {
      ctx.operation = 'action:run';
      await handleActionCall({
        req,
        res: ctx.res,
        raw: ctx.rawRes,
        config,
        module: actions,
        signal: ctx.signal,
        callerId: callerIdOf(ctx, req),
        lineage: lineageOf(req)
      });

      return true;
    }

    if (addressesAction || !connectors) {
      ctx.operation = 'action';
      ctx.res.setStatus(404);
      ctx.res.setHeader('Content-Type', 'application/json; charset=utf-8');
      ctx.res.send(JSON.stringify({ error: 'This server runs no actions', reason: 'not_found' }));

      return true;
    }

    ctx.operation = 'action';
    await handleAction(req, ctx.res, config, connectors);

    return true;
  };
