/**
 * Which space a request is for — its domain, a free sub-domain, a credential, an authoring preview — and, in a space
 * that serves many tenants, which of them (`tenants`); and the cache that
 * keeps the answer: the resolution a page server renders with, apart from the renderer. A process that serves no pages
 * (a worker, an API) resolves spaces through this and loads nothing of React or the SDK.
 */
export {
  authoringPreview,
  createFileTenants,
  createMemoryCache,
  createSpaceAdapters,
  fixedSpace,
  isBranchAddress,
  parsePreviewLabel,
  presentsCredential,
  PREVIEW_KEY_LENGTH,
  previewLabel,
  refuse,
  renderGrant,
  snapshotPreview,
  tenantDomain,
  tenantWildcard,
  verifiedDomain,
  wildcardSubdomain
} from './adapters/space';
export type {
  AuthoringPreviewOptions,
  BranchAddress,
  DeploymentRow,
  FileTenants,
  FileTenantsConfig,
  PreviewAddress,
  RenderGrantOptions,
  SnapshotAddress,
  SnapshotPreviewOptions,
  SpaceAdapters,
  SpaceAdaptersConfig,
  SpaceCache,
  SpaceRefusal,
  SpaceResolution,
  SpaceResolver,
  Tenancy,
  TenantDirectory,
  TenantHint,
  TenantAwareResolution,
  TenantRecord,
  TenantsAdapter,
  WildcardSubdomainOptions
} from './adapters/space';
