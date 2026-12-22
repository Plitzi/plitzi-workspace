import useActionsAttention from '@pmodules/Actions/useActionsAttention';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

/** What of the space's server asks for a look: its actions, and the environments its runtime stopped in. */
const useServerAttention = () => {
  const { may } = useSpaceAccess();
  const actions = useActionsAttention(may('spaceCode'));
  const { data: runtimeErrors = 0 } = useGraphQL(
    may('spaceCode') ? 'SpaceRuntime' : null,
    data => data?.SpaceRuntime.environments.filter(environment => Boolean(environment.error)).length
  );

  return { actions, runtimeErrors };
};

export default useServerAttention;
