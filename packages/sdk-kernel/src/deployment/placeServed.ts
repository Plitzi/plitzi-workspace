import type { Environment } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';

/**
 * Where a request's pages' documents are read from: its deployment's environment and, apart, a branch of it previewed
 * at its address. Every read of what a page draws — the page server's, a server element's write, a call's settings —
 * asks this place, so a branch's preview never reads its environment's design.
 */
export const placeServed = (deployment: { environment?: Environment; branch?: string } | undefined): WorkingPlace => ({
  environment: deployment?.environment ?? 'main',
  ...(deployment?.branch === undefined ? {} : { branch: deployment.branch })
});
