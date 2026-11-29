import { useMemo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import Actions from '@pmodules/Actions/Actions';
import useActionsAttention from '@pmodules/Actions/useActionsAttention';
import AttentionMark from '@pmodules/App/components/AttentionMark';
import Notice from '@pmodules/App/components/Notice';
import ViewNav from '@pmodules/App/components/ViewNav';
import Connectors from '@pmodules/Connectors/Connectors';
import Credentials from '@pmodules/Credentials';
import Data from '@pmodules/Data';
import Functions from '@pmodules/Functions';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';
import Runtime from '@pmodules/Runtime';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import ServerOverview from './components/ServerOverview';

import type { ViewNavGroup, ViewNavSection } from '@pmodules/App/components/ViewNav';

type Gated = ViewNavSection & { needs: string };

/** Each section with the space permission it takes: the data is the content's, the credentials the manager's. */
const BUILD: Gated[] = [
  { id: 'actions', label: 'Actions', icon: 'fa-solid fa-bolt', content: <Actions />, needs: 'spaceCode' },
  { id: 'functions', label: 'Functions', icon: 'fa-solid fa-code', content: <Functions />, needs: 'spaceCode' }
];

const DATA: Gated[] = [
  { id: 'data', label: 'Data', icon: 'fa-solid fa-database', content: <Data />, needs: 'spaceContent' },
  { id: 'connectors', label: 'Connectors', icon: 'fa-solid fa-plug', content: <Connectors />, needs: 'spaceCode' }
];

const KEYS: Gated[] = [
  { id: 'credentials', label: 'Credentials', icon: 'fa-solid fa-key', content: <Credentials />, needs: 'spaceManage' }
];

const FOOTER: Gated[] = [
  { id: 'runtime', label: 'Runtime', icon: 'fa-solid fa-microchip', content: <Runtime />, needs: 'spaceCode' }
];

/**
 * Everything of the space that runs on a server, opened on an overview — its building blocks and how they stand — with
 * a menu of them: what it builds (actions, functions), the data it keeps and reads, the keys it holds, and its runtime
 * at the foot. Whether the space HAS a server to run them is said once, above them all.
 */
const Server = () => {
  const [hasServerRendering] = useBuilderStore('hasServerRendering');
  const { may } = useSpaceAccess();
  const attention = useActionsAttention(may('spaceCode'));
  const { data: runtimeErrors = 0 } = useGraphQL(
    may('spaceCode') ? 'SpaceRuntime' : null,
    data => data?.SpaceRuntime.environments.filter(environment => Boolean(environment.error)).length
  );
  const { groups, footer } = useMemo(() => {
    const allowed = (sections: Gated[]) => sections.filter(section => may(section.needs));
    const build = allowed(BUILD);
    const data = allowed(DATA);
    const keys = allowed(KEYS);
    const ids = new Set([...build, ...data, ...keys].map(section => section.id));
    const overview: ViewNavGroup = {
      sections: [
        { id: 'overview', label: 'Overview', icon: 'fa-solid fa-house', content: <ServerOverview sections={ids} /> }
      ]
    };

    // What asks for a look is said beside its entry: a warning is never found only by opening the part it is in.
    const marked = build.map(section =>
      section.id === 'actions'
        ? {
            ...section,
            mark: (
              <AttentionMark
                count={attention.count}
                tone={attention.broken ? 'danger' : 'caution'}
                label={`${String(attention.count)} ${attention.count === 1 ? 'action' : 'actions'} to look at`}
              />
            )
          }
        : section
    );

    return {
      groups: [
        overview,
        { label: 'Build', sections: marked },
        { label: 'Data', sections: data },
        { label: 'Keys', sections: keys }
      ].filter(group => group.sections.length > 0),
      footer: allowed(FOOTER).map(section => ({
        ...section,
        mark: (
          <AttentionMark
            count={runtimeErrors}
            tone="danger"
            label={`The runtime stopped with an error in ${String(runtimeErrors)} ${runtimeErrors === 1 ? 'environment' : 'environments'}`}
          />
        )
      }))
    };
  }, [may, attention, runtimeErrors]);

  if (groups.length === 1 && footer.length === 0) {
    return null;
  }

  return (
    <ViewNav
      name="server"
      title="Server"
      groups={groups}
      footer={footer}
      notice={
        !hasServerRendering && (
          <Notice tone="caution">
            <span>
              <b className="font-semibold">No server-rendered deployment.</b> What is here runs on a server or not at
              all: an action reports itself inert and connectors resolve only in this preview. Publish it to a domain
              Plitzi serves to reach visitors.
            </span>
          </Notice>
        )
      }
    />
  );
};

export default Server;
