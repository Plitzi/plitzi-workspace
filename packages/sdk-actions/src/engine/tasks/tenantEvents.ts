import type { ActionTaskContext, ActionTenantRecord } from '../types';
import type { TenantHookEvent, TenantsContract } from '@plitzi/sdk-shared/tenants';

/**
 * What a space does when something happens to a tenant (`settings.tenants.hooks`): the platform starts the action named
 * for the event, once a tenant, IN that tenant — so its steps read and write that tenant (`tenant.get`, its `kv`) and
 * `tenant.notify` writes to its people — whichever run it happened in: a page, a sweep over every tenant, a provider's
 * notification. A hook that cannot be set is said in the run's log, never a reason for what happened to fail.
 */

export const fireTenantHook = async (
  ctx: ActionTaskContext,
  contract: TenantsContract,
  record: Pick<ActionTenantRecord, 'id' | 'slug' | 'name'>,
  event: TenantHookEvent,
  detail: Readonly<Record<string, unknown>> = {}
): Promise<void> => {
  const action = contract.hooks?.[event];
  if (!action) {
    return;
  }

  if (!ctx.laterIn) {
    ctx.log(`The ${event} hook of the tenant "${record.slug}" (${action}) did not run: this server runs no jobs`);

    return;
  }

  try {
    await ctx.laterIn(
      { id: record.id, slug: record.slug },
      {
        action,
        in: 0,
        input: { ...detail, event, tenant: { id: record.id, slug: record.slug, name: record.name } }
      }
    );
  } catch (error) {
    ctx.log(
      `The ${event} hook of the tenant "${record.slug}" (${action}) did not run: ${error instanceof Error ? error.message : String(error)}`
    );
  }
};
