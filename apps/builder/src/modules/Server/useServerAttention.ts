import useActionsAttention from '@pmodules/Actions/useActionsAttention';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import { percentOf, standingOf } from './components/ServerStorage/helpers';

import type { SpaceStorage } from '@plitzi/sdk-shared';

type Attention = { count: number; tone: 'caution' | 'danger'; label: string };

/** What the storage asks for, while it does: nothing for a space whose plan has none and that keeps nothing there. */
const storageAttention = (storage: SpaceStorage | null | undefined): Attention | undefined => {
  const standing = storage ? standingOf(storage) : 'fine';
  if (!storage || standing === 'fine' || standing === 'none') {
    return undefined;
  }

  const labels = {
    closed: 'The server code is out of reach until the space has a plan again',
    ending: 'The plan ended: the server code goes out of reach',
    full: 'The storage is full, so saves are refused',
    nearly: `${String(percentOf(storage))}% of the storage is used`
  };

  return {
    count: 1,
    tone: standing === 'closed' || standing === 'full' ? 'danger' : 'caution',
    label: labels[standing]
  };
};

/** What of the space's server asks for a look: its actions, its storage, and the environments its runtime stopped in. */
const useServerAttention = () => {
  const { reads } = useSpaceAccess();
  const actions = useActionsAttention(reads('spaceCode'));
  const { data: runtimeErrors = 0 } = useGraphQL(
    reads('spaceCode') ? 'SpaceRuntime' : null,
    data => data?.SpaceRuntime.environments.filter(environment => Boolean(environment.error)).length
  );
  const { data: storage } = useGraphQL(reads('spaceContent') ? 'SpaceStorage' : null, data => data?.SpaceStorage);

  return { actions, runtimeErrors, storage: storageAttention(storage) };
};

export default useServerAttention;
