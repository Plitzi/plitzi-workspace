export { HELD_BYTES, HELD_CHECKED_MS, SHARED_DOCUMENT_TTL_S, withHeldDocuments } from './heldDocuments';
export type { HeldDocumentsOptions } from './heldDocuments';
export { DRAFT_REVISION, revisionResolverOf, withSpaceReads } from './spaceReads';
export type { RevisionResolver } from './spaceReads';
export { knowHostDeployment } from './hostDeployment';
export { placeServed } from './placeServed';
export { designServed, versionServed } from './versionServed';
export { MOVED_BASE_OPTIONS, refuseLooseAdapters, refuseLooseEngineConfig, refuseMovedOptions } from './movedConfig';
export { spaceDeploymentMiddleware } from './spaceDeployment';
export { tenantPathStage } from './tenantPath';

export type { DeploymentAdapters, DeployedContext } from './spaceDeployment';
