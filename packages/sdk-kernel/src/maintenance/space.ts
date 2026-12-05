import { MAINTENANCE_CALLS, maintenanceVerdict } from './answer';
import { openMaintenance } from './state';

import type { MaintenanceVerdict } from './answer';
import type { MaintenanceDetails, MaintenanceState } from './state';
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

/**
 * One version an environment of a space serves — its name as a person reads it — and whether it has its maintenance
 * page (`maintenancePageOf` of `@plitzi/sdk-shared/navigation`, read by whoever reads its schema).
 */
export type ServedVersion = { name: string; hasMaintenancePage: boolean };

/**
 * Why an environment of a space may not go under maintenance yet, or nothing: the version in use — what its connected
 * domains show (its latest, or one a domain stays on), the draft its own address shows — has to have its maintenance
 * page (`pageType: 'maintenance'`), or its visitors would be drawn the server's plain page, nothing the space's owner
 * designed. A version kept and shown nowhere is not asked. Nothing served there is refused too: nobody to hold.
 */
export const spaceMaintenanceRefusal = (environment: string, served: readonly ServedVersion[]): string | undefined => {
  if (served.length === 0) {
    return `Nothing is served in ${environment} yet, so there is nobody to put under maintenance. Publish the space there first.`;
  }

  const missing = served.filter(version => !version.hasMaintenancePage).map(version => version.name);
  if (missing.length === 0) {
    return undefined;
  }

  return `${missing.join(', ')} ${missing.length === 1 ? 'has' : 'have'} no maintenance page, so ${environment}'s visitors would see none of the space's own. Make a page its maintenance page ("This page is" in its settings, or "Use as maintenance page" in Pages), and publish it in ${environment}.`;
};

/**
 * An environment of a space put under maintenance: what the deployment keeps (`SpaceMaintenance`, the token hashed in
 * it) and the link's token — said once, as it begins, for whoever should see the space as it is meanwhile.
 */
export const openSpaceMaintenance = (
  details: MaintenanceDetails = {}
): { maintenance: SpaceMaintenance; token: string } => {
  const { opened, token } = openMaintenance(details);

  return { maintenance: opened, token };
};
