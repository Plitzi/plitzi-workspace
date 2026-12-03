import type { Migration, MigrationPlace } from '../types';

/** Only in a file that imports a server package: a project's own `getSchema` is not the server's. */
const importsServer = (text: string): boolean =>
  /from\s*['"]@plitzi\/sdk-(server|kernel|actions)(\/[\w/-]+)?['"]/.test(text);

/**
 * Names no server takes any more, each said with where it is given now. Only those that mean nothing else: an option
 * whose name lives on elsewhere (`rsc.cacheTtlMs`, a domain's `scriptPolicy`) is said by the server as it starts.
 */
const MOVED: Readonly<Record<string, string>> = {
  getSpaceDeployment: 'adapters.space.resolve',
  getOfflineData: 'adapters.space.document',
  getRscData: 'adapters.space.rscData',
  getShareImage: 'adapters.space.shareImage',
  recordScriptPolicyReport: 'adapters.metering.scriptPolicyReport',
  getGrant: 'adapters.authoring.grant',
  admitToolCalls: 'adapters.authoring.admit',
  lookups:
    'adapters.space — getAction is action, listActions actions, listScheduledSpaces scheduled, each other drops its ' +
    'get, and credential answers { kind, values }',
  frameOptions: 'security.frameOptions',
  crossOriginOpenerPolicy: 'security.crossOriginOpenerPolicy',
  crossSiteWrites: 'security.crossSiteWrites',
  trustedTypes: 'security.trustedTypes',
  pluginsCacheDir: 'plugins.cacheDir',
  pluginsTtlMs: 'plugins.ttlMs',
  autoLoadSchemaPlugins: 'plugins.autoLoad',
  ActionLookupsConfig: 'SpaceAdapter (@plitzi/sdk-kernel/types), given as adapters.space',
  ConnectorLookupsConfig: 'SpaceAdapter (@plitzi/sdk-kernel/types), given as adapters.space'
};

/** A property, written out (`frameOptions: 'DENY'`) or by its name alone (`{ getOfflineData }`). */
const PATTERN = new RegExp(`(?<![.\\w])(${Object.keys(MOVED).join('|')})\\s*(?=[:,}])`, 'g');

/**
 * What a server reads from outside it is one adapter per subject — `adapters.space`, `authoring`, `metering` — and its
 * options are grouped (`security`, `cache`, `plugins`): each place a project's source says one the old way is said,
 * with where it goes; none is written, since a value moves into a group the author's code builds.
 */
export const groupedAdapters: Migration = {
  id: 'groupedAdapters',
  since: '0.39.29',
  scope: 'always',
  start:
    () =>
    ({ text }) => {
      if (!importsServer(text)) {
        return Promise.resolve([]);
      }

      const places: MigrationPlace[] = [...text.matchAll(PATTERN)].map(match => ({
        line: text.slice(0, match.index).split('\n').length,
        what: `${match[1]} is ${MOVED[match[1]] ?? ''} now`
      }));

      return Promise.resolve(places);
    }
};
