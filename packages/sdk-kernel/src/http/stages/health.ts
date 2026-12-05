import { maintenanceHealth } from '../../maintenance/answer';
import { reportedSchemas } from '../../schemas/registry';
import { buildHealthPayload } from '../health';
import { isStopping } from '../stopping';

import type { Stage } from '../types';

/**
 * Liveness/readiness endpoint for standalone servers (k8s probes). Always answers at /health so every server built
 * on sdk-server has one without the consumer wiring it. The body is the generic identity payload (from
 * `config.health.name/version/role`) unless `payload` overrides it entirely.
 *
 * `check` is what makes it a readiness probe: it reports live state — the stores this process depends on, most
 * often — and `healthy: false` answers 503 so an orchestrator stops routing to a replica that cannot serve. A
 * server that answered 200 while its database was gone is one an orchestrator keeps sending traffic to.
 */
export const healthStage: Stage = async ctx => {
  const health = ctx.config.health;
  if (ctx.req.path !== (health?.path ?? '/health')) {
    return false;
  }

  const payload = health?.payload ?? buildHealthPayload(health);
  let live: Record<string, unknown> = {};

  if (health?.check) {
    try {
      live = await health.check();
    } catch (error: unknown) {
      // A check that throws has answered the question. Reporting it as a 500 would read as "the health endpoint is
      // broken" when what is broken is the thing it was asked about.
      live = { healthy: false, reason: error instanceof Error ? error.message : String(error) };
    }
  }

  // Told to stop: still answering while it finishes, and taken out of rotation by whoever reads this.
  if (isStopping(ctx.config)) {
    live = { ...live, healthy: false, stopping: true, reason: 'stopping: finishing what it runs, taking nothing new' };
  }

  // Where each database schema its stores keep stands — what an upgrade would migrate, and whether the server does it
  // itself (`schemas`, `@plitzi/sdk-kernel/schemas`). Absent where no store keeps one.
  const schemas = reportedSchemas();

  ctx.res.setHeader('Content-Type', 'application/json');
  ctx.res.setStatus(live.healthy === false ? 503 : 200);
  // Under maintenance it still answers 200: the replicas serve the maintenance page, and a balancer that took them all
  // out of rotation would answer nothing at all.
  ctx.res.send(
    JSON.stringify({ ...payload, ...(schemas.length > 0 ? { schemas } : {}), ...maintenanceHealth(), ...live })
  );

  return true;
};
