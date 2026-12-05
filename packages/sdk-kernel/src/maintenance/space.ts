import { MAINTENANCE_CALLS, maintenanceVerdict } from './answer';
import { maintenanceBegun } from './state';

import type { MaintenanceVerdict } from './answer';
import type { MaintenanceDetails, MaintenanceState } from './state';
import type { Stage } from '../http/types';
import type { SpaceMaintenance } from '@plitzi/sdk-shared';

export const spaceMaintenanceState = (maintenance: SpaceMaintenance): MaintenanceState => ({
  on: true,
  ...maintenance
});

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
 * A space's environment under maintenance (`SSRSpaceDeployment.maintenance`), once the deployment is resolved. Nothing
 * of it runs while it lasts, whoever asks: every call — an action, a function's route, a server element, a channel — is
 * answered 503 in words (the engine refuses any run that reaches it the same way, `maintenance`). Every page is its
 * maintenance page — a visitor's, its own people's: a page that runs nothing would draw them empty — left to a server
 * that serves pages (`pages`) to draw, `req.ctx.spaceMaintenance` set. Only an author's preview draws its pages, to
 * design them. A server of calls alone answers everything in words.
 */
export const createSpaceMaintenanceStage =
  (options: { pages: boolean }): Stage =>
  ({ req, res }) => {
    const deployment = req.ctx.spaceDeployment;
    const maintenance = deployment?.maintenance;
    if (!maintenance) {
      return false;
    }

    if (!options.pages || MAINTENANCE_CALLS.test(req.path)) {
      const refused = maintenanceVerdict(
        {
          path: req.path,
          query: {},
          header: name => (name === 'accept' ? 'application/json' : undefined),
          secure: false
        },
        spaceMaintenanceState(maintenance)
      );

      return refused.pass ? false : answer(res, refused);
    }

    if (!deployment.authoring) {
      req.ctx.spaceMaintenance = maintenance;
    }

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

/** An environment of a space put under maintenance now: what the deployment keeps (`SpaceMaintenance`). */
export const openSpaceMaintenance = (details: MaintenanceDetails = {}): SpaceMaintenance => maintenanceBegun(details);
