/**
 * What stands in front of the servers — an nginx, CloudFront, Cloud CDN, Cloudflare — told to drop the copy of a space's
 * maintenance page it keeps (`/_plitzi/maintenance`), on a publish, a rollback or a release: a deployment's purgers,
 * built from its environment (`PLITZI_EDGE_PURGE`), and `plitzi-server edge purge` for a pipeline. Apart from every
 * server: a page server never loads it, and an SDK of a cloud is loaded only where its purger is used.
 */

export {
  cloudflarePurge,
  cloudFrontInvalidate,
  EDGE_PURGE_ENV,
  edgePurgersFromEnv,
  googleCloudInvalidate,
  nginxRefresh,
  purgeMaintenanceCopies
} from './core/edge/purge';

export type { EdgePurgeOutcome, EdgePurger } from './core/edge/purge';
