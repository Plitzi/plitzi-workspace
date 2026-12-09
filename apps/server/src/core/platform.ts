import { createPageEngine } from '@plitzi/sdk-actions/worker';
import { dataDirLookup } from '@plitzi/sdk-kernel/data';
import { refuseLooseEngineConfig, withSpaceReads } from '@plitzi/sdk-kernel/deployment';

import { publicAccountOf } from './auth/users';
import { authOf, createServer } from './createServer';

import type { UsersAdapter } from './auth/users';
import type { ServerConfig } from './createServer';
import type { SSRServer } from '../types';
import type { PipelineExtensions } from './http/pageContext';
import type { EngineOptions } from '@plitzi/sdk-actions/types';
import type { SpaceAdapter } from '@plitzi/sdk-kernel/types';

/** A page server and its actions engine in one process: the page server's configuration and the engine's. */
export type PlatformConfig = Omit<ServerConfig, 'engine'> & EngineOptions;

/** The space as the engine runs it: its data from the files of `dataDir` when the deployment keeps none. */
const engineSpace = <S extends SpaceAdapter>(space: S, dataDir: string | undefined): S =>
  !space.data && dataDir ? { ...space, data: dataDirLookup(dataDir) } : space;

/**
 * The people the engine reads (`ctx.visitors.get`): who the deployment says belongs to a space (`users.visitors`), or —
 * when it says nothing of it — every account of this server, public fields alone.
 */
const withVisitors = (users: UsersAdapter | undefined): Pick<UsersAdapter, 'visitors'> | undefined => {
  if (!users) {
    return undefined;
  }

  const publicAccount = publicAccountOf(users.accounts);

  return { visitors: users.visitors ?? { find: (_spaceId, _environment, who) => publicAccount(who) } };
};

/**
 * Pages and actions in one process (docs/en/server-packages.md, D11): the actions engine built from `action`, `functions`
 * and `realtime` over the space's adapter, and handed to the page server `createServer` makes of the rest. What `yarn start`, a project's own
 * server and most self-hosted deployments run; a deployment whose actions run on a worker of their own uses
 * `createServer` for its pages.
 */
export const createPlatform = (
  { action, functions, realtime, ...pages }: PlatformConfig,
  extensions?: PipelineExtensions
): SSRServer => {
  refuseLooseEngineConfig({ ...pages, ...(action ? { action } : {}) }, 'createPlatform');
  const people = withVisitors(pages.adapters.users);
  // One reader of the space for the pages and the engine (`withSpaceReads`): a page and the call it makes read the same
  // parsed document, at the same revision.
  const space = withSpaceReads(pages.adapters.space, { redis: pages.redis });
  const served = { ...pages, adapters: { ...pages.adapters, space } };
  // One auth for the pages and the engine: an owner a task makes is told to the sessions the pages read.
  const auth = authOf(pages.adapters.users, pages.auth, pages.redis);
  const accountChanged = auth?.ssrIdentityAdapters.accountChanged;
  // The page server's configuration, the engine's beside it: what the engine reads of the first — the space, its people
  // and tenants, the meter, the log, `outbound` — is the same object the pages are served with.
  const engine = createPageEngine({
    ...served,
    adapters: {
      ...served.adapters,
      space: engineSpace(space, pages.dataDir),
      ...(people
        ? { users: { ...pages.adapters.users, ...people, ...(accountChanged ? { accountChanged } : {}) } }
        : {})
    },
    ...(action ? { action } : {}),
    ...(functions ? { functions } : {}),
    ...(realtime === undefined ? {} : { realtime })
  });

  return createServer({ ...served, ...(engine ? { engine } : {}) }, extensions, { auth });
};
