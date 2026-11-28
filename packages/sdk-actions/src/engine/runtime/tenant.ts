import type { SSRRequest } from '@plitzi/sdk-kernel/types';
import type { RunTenant } from '@plitzi/sdk-shared';

/**
 * The tenant a request was made for, as the run it starts carries it: what its address named — resolved with its space
 * (`req.ctx.spaceDeployment.tenant`), never a field of what it sent.
 */
export const runTenantOf = (req: Pick<SSRRequest, 'ctx'>): RunTenant | undefined => {
  const tenant = req.ctx.spaceDeployment?.tenant;

  return tenant ? { id: tenant.id, slug: tenant.slug } : undefined;
};
