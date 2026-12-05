import { createSpaceMaintenanceStage } from '@plitzi/sdk-kernel/maintenance';

import type { SSRContext } from '../pageContext';
import type { Stage } from '@plitzi/sdk-kernel/http';

/** One stage per space adapter: what it asks to tell the space's own people apart (`space.member`) is the adapter's. */
const stages = new WeakMap<object, Stage>();

/**
 * A space's environment under maintenance (`SSRSpaceDeployment.maintenance`), once the host is resolved and the visitor
 * known: an author's preview, the link's holder and the space's own people see it as it is; anyone else's call is
 * answered 503, and their page is the space's maintenance page — drawn at that address with a 503 (`prepareRender`) —
 * or the server's, where the space has none.
 */
export const spaceMaintenanceStage: Stage<SSRContext> = ctx => {
  const { space } = ctx.config.adapters;
  let stage = stages.get(space);
  if (!stage) {
    stage = createSpaceMaintenanceStage({ pages: true, ...(space.member ? { member: space.member } : {}) });
    stages.set(space, stage);
  }

  return stage(ctx);
};
