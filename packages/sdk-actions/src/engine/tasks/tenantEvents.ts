import { laterFor } from '../jobs/later';

import type { LaterDeps } from '../jobs/later';
import type { ActionTaskContext, ActionTenantRecord } from '../types';
import type { Environment, RunTenant } from '@plitzi/sdk-shared';
import type { LaterAnswer, LaterRequest } from '@plitzi/sdk-shared/functions';
import type { TenantHookEvent, TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * What a space does when something happens to a tenant (`settings.tenants.hooks`): the platform starts the action named
 * for the event, once a tenant, IN that tenant — so its steps read and write that tenant (`tenant.get`, its `kv`) and
 * `tenant.notify` writes to its people — whichever run it happened in: a page, a sweep over every tenant, a provider's
 * notification, or none — a deployment's own console changing a tenant (`tenantHooksOutside`). A hook that cannot be set
 * is said, never a reason for what happened to fail.
 */

type HookTenant = Pick<ActionTenantRecord, 'id' | 'slug' | 'name'>;

/** Starts one of the space's actions later, in a tenant. */
type StartIn = (tenant: RunTenant, request: LaterRequest) => Promise<LaterAnswer>;

const startHook = async (
  startIn: StartIn | undefined,
  log: (line: string) => void,
  contract: TenantsContract,
  record: HookTenant,
  event: TenantHookEvent,
  detail: Readonly<Record<string, unknown>>
): Promise<void> => {
  const action = contract.hooks?.[event];
  if (!action) {
    return;
  }

  if (!startIn) {
    log(`The ${event} hook of the tenant "${record.slug}" (${action}) did not run: this server runs no jobs`);

    return;
  }

  try {
    await startIn(
      { id: record.id, slug: record.slug },
      {
        action,
        in: 0,
        input: { ...detail, event, tenant: { id: record.id, slug: record.slug, name: record.name } }
      }
    );
  } catch (error) {
    log(
      `The ${event} hook of the tenant "${record.slug}" (${action}) did not run: ${error instanceof Error ? error.message : String(error)}`
    );
  }
};

/** A hook started from a run of the platform's tasks — in the tenant it is about, whichever run it is. */
export const fireTenantHook = (
  ctx: ActionTaskContext,
  contract: TenantsContract,
  record: HookTenant,
  event: TenantHookEvent,
  detail: Readonly<Record<string, unknown>> = {}
): Promise<void> => startHook(ctx.laterIn, line => ctx.log(line), contract, record, event, detail);

/**
 * The same hooks, started from outside any run: a deployment's own console that changes a tenant — its status, from the
 * space's people — tells the space as the platform's tasks do, through the same queue (`ActionJobsConfig.queue`).
 */
export const tenantHooksOutside = (
  deps: LaterDeps,
  scope: { spaceId: number; environment: Environment },
  log: (line: string) => void
) => ({
  fire: (
    contract: TenantsContract,
    record: HookTenant,
    event: TenantHookEvent,
    detail: Readonly<Record<string, unknown>> = {}
  ): Promise<void> =>
    startHook(
      deps.queue() ? (tenant, request) => laterFor(deps, { ...scope, tenant }).later(request) : undefined,
      log,
      contract,
      record,
      event,
      detail
    )
});
