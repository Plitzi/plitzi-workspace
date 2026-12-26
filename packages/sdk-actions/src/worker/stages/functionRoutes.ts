import { versionServed } from '@plitzi/sdk-kernel/deployment';
import { writeWebResponse } from '@plitzi/sdk-kernel/http';
import { clientIp, readRawBytes, requestOrigin } from '@plitzi/sdk-kernel/http';
import { FUNCTION_ROUTES_PREFIX } from '@plitzi/sdk-shared/actions';

import { runTenantOf } from '../../engine/runtime/tenant';

import type { ActionsModule } from '../../engine/module';
import type { BaseContext, Stage } from '@plitzi/sdk-kernel/http';

/**
 * The space's functions answering HTTP under `/fn/`: a request there that a declared route answers is run
 * by it — the deployment's own routes first, then the space's, in the sandbox — and anything else goes on to the page
 * server, which answers as it would have. `/fn` is never a page: its slug is refused, so the path is the functions'.
 *
 * After the auth chain, so `ctx.user` is who the session says; the session itself never reaches the code. In a space of
 * many tenants, after the tenant is resolved from the address (`tenantPathStage`), so the route runs for it.
 */
export const createFunctionRoutesStage =
  (actions: ActionsModule): Stage<BaseContext> =>
  async ctx => {
    const { req } = ctx;
    const { spaceId, environment = 'main' } = req.ctx.spaceDeployment ?? {};
    if (typeof spaceId !== 'number' || !req.path.startsWith(`${FUNCTION_ROUTES_PREFIX}/`)) {
      return false;
    }

    // The tenant the address named, as an action's run is told it: the route's `ctx.tenant`, `kv` and topics are its.
    const tenant = runTenantOf(req);
    const route = await actions.routeFor(
      {
        spaceId,
        environment,
        at: versionServed(req.ctx.spaceDeployment),
        ...(req.ctx.user ? { user: req.ctx.user } : {}),
        callerId: req.ctx.user ? `user:${String(req.ctx.user.id)}` : `ip:${clientIp(ctx.raw, req)}`,
        ...(requestOrigin(req) ? { origin: requestOrigin(req) } : {}),
        ...(tenant ? { tenant } : {}),
        signal: ctx.signal
      },
      req.method,
      req.path.slice(FUNCTION_ROUTES_PREFIX.length)
    );
    if (!route) {
      return false;
    }

    ctx.operation = 'function:route';
    const headers = new Headers();
    Object.entries(req.headers).forEach(([name, value]) => {
      if (!name.startsWith(':') && value !== undefined) {
        headers.set(name, Array.isArray(value) ? value.join(', ') : value);
      }
    });
    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const { response, streamed } = await route.handle(
      new Request(`${requestOrigin(req) || `${req.protocol}://${req.hostname}`}${req.url}`, {
        method: req.method,
        headers,
        ...(hasBody ? { body: new Uint8Array(await readRawBytes(ctx.raw)) } : {})
      })
    );

    // Always fresh: an answer computed per request is not one a cache in front of the page server may keep.
    if (!response.headers.has('cache-control')) {
      response.headers.set('Cache-Control', 'no-store');
    }

    // Written as it comes — a runtime's stream, the deployment's own code — and ended when the visitor leaves.
    if (streamed) {
      await writeWebResponse(ctx.rawRes, response, ctx.signal);

      return true;
    }

    ctx.res.setStatus(response.status);
    response.headers.forEach((value, name) => {
      ctx.res.setHeader(name, value);
    });
    ctx.res.send(Buffer.from(await response.arrayBuffer()));

    return true;
  };
