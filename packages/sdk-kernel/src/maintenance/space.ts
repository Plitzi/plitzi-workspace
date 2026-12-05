import { MAINTENANCE_CALLS, maintenanceVerdict } from './answer';

import type { MaintenanceVerdict } from './answer';
import type { MaintenanceState } from './state';
import type { Stage } from '../http/types';
import type { SpaceMaintenance, SSRUser } from '@plitzi/sdk-shared';

/** The cookie the link of a space's maintenance leaves, apart from the deployment's. */
export const SPACE_MAINTENANCE_COOKIE = 'plitzi-space-maintenance';

export const spaceMaintenanceState = (maintenance: SpaceMaintenance): MaintenanceState => ({
  on: true,
  ...maintenance
});

const headerOf = (headers: Record<string, string | string[] | undefined>, name: string): string | undefined => {
  const value = headers[name];

  return Array.isArray(value) ? value[0] : value;
};

/** A response the stage answers with: a refusal's status, headers and body. */
const answer = (res: Parameters<Stage>[0]['res'], verdict: Exclude<MaintenanceVerdict, { pass: true }>): true => {
  res.setStatus(verdict.status);
  for (const [name, value] of Object.entries(verdict.headers)) {
    res.setHeader(name, value);
  }
  res.send(verdict.body);

  return true;
};

/**
 * A space's environment under maintenance (`SSRSpaceDeployment.maintenance`), after the deployment is resolved and the
 * visitor known. Nothing of it runs while it lasts, whoever asks: every call — an action, a function's route, a server
 * element, a channel — is answered 503 in words, its own people's, the link's holder's and an author's preview's too
 * (the engine refuses any run that reaches it the same way, `maintenance`). Its pages are looked at, not run: an
 * author's preview, the link's holder (`?plitzi-maintenance=<token>`, then a cookie) and the space's own people
 * (`member`) see them as they are; anyone else's — on a server that serves pages (`pages`) — is left to it to answer
 * with the space's maintenance page, `req.ctx.spaceMaintenance` set. A server of calls alone answers everything in words.
 */
export const createSpaceMaintenanceStage =
  (options: { pages: boolean; member?: (spaceId: number, user: SSRUser) => Promise<boolean> }): Stage =>
  async ({ req, res }) => {
    const deployment = req.ctx.spaceDeployment;
    const maintenance = deployment?.maintenance;
    if (!maintenance) {
      return false;
    }

    const state = spaceMaintenanceState(maintenance);
    if (!options.pages || MAINTENANCE_CALLS.test(req.path)) {
      // Asked with no way through: a call passes for nobody.
      const refused = maintenanceVerdict(
        {
          path: req.path,
          query: {},
          header: name => (name === 'accept' ? 'application/json' : undefined),
          secure: false
        },
        state,
        SPACE_MAINTENANCE_COOKIE
      );

      return refused.pass ? false : answer(res, refused);
    }

    if (deployment.authoring) {
      return false;
    }

    const verdict = maintenanceVerdict(
      {
        path: req.path,
        query: req.query,
        header: name => headerOf(req.headers, name),
        secure: req.protocol === 'https'
      },
      state,
      SPACE_MAINTENANCE_COOKIE
    );
    if (verdict.pass) {
      if (verdict.setCookie) {
        res.setHeader('Set-Cookie', verdict.setCookie);
      }

      return false;
    }

    // Its own people see it as it is: asked only now, of someone signed in.
    const { user } = req.ctx;
    if (user && typeof deployment.spaceId === 'number' && (await options.member?.(deployment.spaceId, user))) {
      return false;
    }

    req.ctx.spaceMaintenance = maintenance;

    return false;
  };
