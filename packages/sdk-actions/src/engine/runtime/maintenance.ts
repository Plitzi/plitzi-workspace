import {
  maintenanceMessage,
  maintenanceNow,
  maintenanceRetryAfter,
  spaceMaintenanceState
} from '@plitzi/sdk-kernel/maintenance';

import type { ActionLookups } from '../types';
import type { MaintenanceState } from '@plitzi/sdk-kernel/maintenance';
import type { Environment } from '@plitzi/sdk-shared';

/** Why nothing may run now, in a visitor's words, and in how many seconds to ask again (`Retry-After`). */
export type MaintenanceRefusal = { message: string; retryAfterSeconds: number };

const refusalOf = (state: MaintenanceState): MaintenanceRefusal => ({
  message: maintenanceMessage(state),
  retryAfterSeconds: maintenanceRetryAfter(state)
});

/**
 * Why nothing of a space's environment may run now, or nothing: the deployment under maintenance — a pause of every
 * space — or that environment of the space (`space.maintenance`), its owner's. Asked before every run, whoever asks:
 * its visitors, its own people, the link's holder, an author's preview, a webhook, a deployment's own trigger — no write
 * lands while its data is being changed.
 */
export const maintenanceRefusal = async (
  lookups: Pick<ActionLookups, 'getMaintenance'>,
  spaceId: number,
  environment: Environment
): Promise<MaintenanceRefusal | undefined> => {
  const deployment = maintenanceNow();
  if (deployment.on) {
    return refusalOf(deployment);
  }

  const space = await lookups.getMaintenance?.(spaceId, environment);

  return space ? refusalOf(spaceMaintenanceState(space)) : undefined;
};
