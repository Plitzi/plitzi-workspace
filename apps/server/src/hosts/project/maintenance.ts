import { openSpaceMaintenance } from '@plitzi/sdk-kernel/maintenance';
import { maintenancePageOf } from '@plitzi/sdk-shared/navigation';

import type { SpaceAdapter, SSRRequest } from '@plitzi/sdk-kernel/types';
import type { Schema, SpaceMaintenance } from '@plitzi/sdk-shared';

/** What a project says of its space's maintenance (`serverOptions.spaceMaintenance`): what visitors read, and when. */
export type ProjectSpaceMaintenance = { message?: string; until?: string };

/**
 * The project's space under maintenance, as its server starts — or nothing, where the project asks none. Refused, so
 * the server does not start serving it otherwise: a space read from Plitzi, which puts it under maintenance itself;
 * a space with no maintenance page, whose visitors would see none of its own; an end that is no date.
 */
export const projectMaintenance = (
  asked: ProjectSpaceMaintenance | undefined,
  space: { schema: Pick<Schema, 'flat' | 'pages'> } | 'cloud' | undefined
): SpaceMaintenance | undefined => {
  if (!asked) {
    return undefined;
  }

  const where = '[maintenance] spaceMaintenance in src/config/serverOptions.ts';
  if (space === 'cloud') {
    throw new Error(
      `${where}: this space is read from Plitzi, which puts it under maintenance itself — plitzi space maintenance on.`
    );
  }

  if (space && maintenancePageOf(space.schema) === undefined) {
    throw new Error(
      `${where}: the space has no maintenance page, so its visitors would see none of its own. Make one — "This page is" in a page's settings, or type: 'maintenance' in its source.`
    );
  }

  try {
    return openSpaceMaintenance(asked);
  } catch (error) {
    throw new Error(`${where}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
  }
};

/**
 * The project's space adapter with its space under maintenance: every request's resolution says it — each page its
 * maintenance page, each call refused — and so does every run the engine asks about (`maintenance`). The resolution
 * keeps what it carries besides (a tenant-aware one, `withTenants`).
 */
export const maintainedSpace = <S extends SpaceAdapter>(
  space: S,
  maintenance: SpaceMaintenance | undefined
): S & Pick<SpaceAdapter, 'maintenance'> => {
  if (!maintenance) {
    return space;
  }

  const { resolve } = space;
  const asked = { maintenance: () => Promise.resolve(maintenance) };
  if (!resolve) {
    return { ...space, ...asked };
  }

  const maintained = Object.assign(async (req: SSRRequest) => ({ ...(await resolve(req)), maintenance }), resolve);

  return { ...space, ...asked, resolve: maintained };
};
