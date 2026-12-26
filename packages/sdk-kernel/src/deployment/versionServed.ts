import { placeServed } from './placeServed';

import type { Environment, SpaceRevision } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';

type Served = { environment?: Environment; revision?: number; branch?: string; version?: SpaceRevision };

/**
 * Which version of the space a request's server half is read at — what it calls, the connectors and the data it reads —:
 * the one its deployment is trying (`SSRSpaceDeployment.version`), else what its place serves. Environment and revision
 * from the same record: one of the deployment and the other from elsewhere could name a version nobody published.
 *
 * Never where it runs: that is the deployment's `environment`, whose `kv`, tenants and jobs a run writes.
 */
export const versionServed = (deployment: Served | undefined, environment: Environment = 'main'): SpaceRevision =>
  deployment?.version ?? {
    environment: deployment?.environment ?? environment,
    revision: deployment?.revision ?? 0
  };

/**
 * Where a server element is read when the page's own documents are not at hand — a refresh, a write —: in the version
 * being tried, as what it calls is, else where the pages are (`placeServed`), a branch's design over its environment.
 */
export const designServed = (deployment: Served | undefined): { place: WorkingPlace; revision: number } =>
  deployment?.version
    ? { place: { environment: deployment.version.environment }, revision: deployment.version.revision }
    : { place: placeServed(deployment), revision: deployment?.revision ?? 0 };
