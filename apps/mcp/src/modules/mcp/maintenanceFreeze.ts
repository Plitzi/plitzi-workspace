import { maintenanceNow } from '@plitzi/sdk-kernel/maintenance';

import type { SpaceMaintenanceStatus } from '@plitzi/sdk-shared';

/**
 * Under maintenance an agent changes nothing: a migration changes the data under it, and a write landing halfway is the
 * corruption a maintenance exists to prevent. The deployment's maintenance holds every write, the operator's token
 * included (it lets a person look, never an agent write); a space's holds that space's — its draft, its data, its
 * releases — while any of its environments is under one, all but ending it (`plitzi_maintenance off`). A person in the
 * builder still edits the draft: that is theirs to judge.
 */

/** What a refused write answers, as a state of the connection rather than a broken server. */
export const MAINTENANCE_FREEZE_CODE = 'UNDER_MAINTENANCE';

const PLATFORM_FREEZE =
  'Plitzi is under maintenance: an agent changes nothing meanwhile, whoever it acts for — reading still works. Try again once it ends.';

const environmentName = (environment: string): string => (environment === 'main' ? 'the draft' : environment);

/** Why the deployment's maintenance refuses every write now, or nothing. */
export const platformFreeze = (): string | undefined => (maintenanceNow().on ? PLATFORM_FREEZE : undefined);

/**
 * Why a write to the space is refused now — the deployment's maintenance, or one of the space's environments under its
 * own — or nothing. A status that cannot be read refuses too: a write is never let through on a guess.
 */
export const writeFreeze = async (
  status: (() => Promise<SpaceMaintenanceStatus[]>) | undefined
): Promise<string | undefined> => {
  const platform = platformFreeze();
  if (platform || !status) {
    return platform;
  }

  let held: SpaceMaintenanceStatus[];
  try {
    held = (await status()).filter(entry => entry.maintenance !== undefined);
  } catch (error) {
    return `Whether this space is under maintenance could not be read (${error instanceof Error ? error.message : String(error)}), so nothing of it is changed: try again in a moment.`;
  }

  if (held.length === 0) {
    return undefined;
  }

  const names = held.map(entry => environmentName(entry.environment)).join(', ');

  return `This space is under maintenance (${names}): an agent changes nothing of it meanwhile — its draft, its data, its releases — so what the maintenance changes is not changed under it. Reading still works; end it with plitzi_maintenance off, once it is done, to write again.`;
};
