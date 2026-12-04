import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { personalSealing } from '@plitzi/sdk-kernel/sealing';
import { TAKEN_TENANTS_FILE, TENANTS_FILE } from '@plitzi/sdk-shared/project';
import { checkTakenTenants, checkTenantsContract } from '@plitzi/sdk-shared/tenants';

import { createFileTenants } from '../../adapters/space';

import type { AuthoredDocuments } from './watchSpace';
import type { FileTenants } from '../../adapters/space';
import type { Environment } from '@plitzi/sdk-shared';
import type { TakenTenant, TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * The tenants a project's space serves when the project keeps them itself: `state/tenants.json`, started with the
 * tenants the space was taken out of Plitzi with (`.plitzi/tenants.json`).
 */

/** The space's contract, as the project's space declares it now: authored again on a save. */
const contractOf = (documents: AuthoredDocuments | undefined): TenantsContract | undefined => {
  const declared = documents?.schema.settings.tenants;
  const checked = declared === undefined ? undefined : checkTenantsContract(declared);

  return checked?.ok ? checked.contract : undefined;
};

/**
 * The tenants the space was taken out of Plitzi with — none when the project was not made from a space, or has none.
 * A file that does not read is said, with what is wrong in it, and serves none: the project still starts.
 */
export const readTakenTenants = (root: string, warn: (message: string) => void): TakenTenant[] => {
  const file = path.join(root, TAKEN_TENANTS_FILE);
  if (!existsSync(file)) {
    return [];
  }

  let written: unknown;
  try {
    written = JSON.parse(readFileSync(file, 'utf-8'));
  } catch (error: unknown) {
    warn(
      `[tenants] ${TAKEN_TENANTS_FILE} is not JSON (${error instanceof Error ? error.message : String(error)}): no tenant taken out of Plitzi is served. Fix the file, or take it out again with plitzi create --from.`
    );

    return [];
  }

  const checked = checkTakenTenants(written);
  if (!checked.ok) {
    warn(
      `[tenants] ${TAKEN_TENANTS_FILE} does not read — ${checked.problem}: no tenant taken out of Plitzi is served. Fix the file, or take it out again with plitzi create --from.`
    );

    return [];
  }

  return checked.tenants;
};

/**
 * The project's own tenants, kept beside what its actions keep and reached by path (`/acme`) and by sub-domain on this
 * machine (`acme.localhost`), once the space declares `settings.tenants`. `taken` is what the file starts with.
 */
export const projectTenants = ({
  stateDir,
  spaceId,
  environment,
  documents,
  taken
}: {
  stateDir: string;
  spaceId: number;
  /** The environment the space is served as: the tenants taken out of Plitzi are that environment's. */
  environment: Environment;
  documents: () => AuthoredDocuments | undefined;
  taken: readonly TakenTenant[];
}): FileTenants =>
  createFileTenants({
    file: path.join(stateDir, path.basename(TENANTS_FILE)),
    contract: () => Promise.resolve(contractOf(documents())),
    // Served the moment the space declares them, by the addressings this machine answers.
    tenancy: () => (contractOf(documents()) ? { addressing: ['path', 'subdomain'] } : undefined),
    // `PLITZI_SEALING_KEY` (32 bytes, base64) seals the brand's personal fields; without it, the file says so once.
    ...(process.env.PLITZI_SEALING_KEY
      ? { sealing: personalSealing(Buffer.from(process.env.PLITZI_SEALING_KEY, 'base64')) }
      : {}),
    log: message => console.warn(message),
    taken: { spaceId, environment, tenants: taken }
  });
