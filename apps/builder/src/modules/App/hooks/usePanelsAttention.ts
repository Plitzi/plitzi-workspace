import { use, useMemo } from 'react';

import { BranchChangesContext } from '@pmodules/Branches';
import useServerAttention from '@pmodules/Server/useServerAttention';

import type { PanelId } from '../panels';

/** What asks for a look in each of the sidebar's panels, in words: nothing for one that asks for none. */
const usePanelsAttention = (): Partial<Record<PanelId, string>> => {
  const { panels } = use(BranchChangesContext);
  const { actions, runtimeErrors } = useServerAttention();

  return useMemo(() => {
    const server = [
      actions.count > 0 && `${String(actions.count)} ${actions.count === 1 ? 'action' : 'actions'} to look at`,
      runtimeErrors > 0 && 'the runtime stopped with an error'
    ].filter(Boolean);

    return {
      ...Object.fromEntries([...panels].map(panel => [panel, 'changed in this branch'])),
      ...(server.length > 0 ? { server: server.join(', ') } : {})
    };
  }, [actions, panels, runtimeErrors]);
};

export default usePanelsAttention;
