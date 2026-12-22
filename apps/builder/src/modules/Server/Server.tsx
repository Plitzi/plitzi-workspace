import { useMemo } from 'react';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import Actions from '@pmodules/Actions/Actions';
import AttentionMark from '@pmodules/App/components/AttentionMark';
import Notice from '@pmodules/App/components/Notice';
import ViewNav from '@pmodules/App/components/ViewNav';
import Connectors from '@pmodules/Connectors/Connectors';
import Credentials from '@pmodules/Credentials';
import Data from '@pmodules/Data';
import Functions from '@pmodules/Functions';
import Runtime from '@pmodules/Runtime';
import Skills from '@pmodules/Skills';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import ServerOverview from './components/ServerOverview';
import ServerStorage from './components/ServerStorage';
import useServerAttention from './useServerAttention';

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

/** What the agents that work on the space are told: it steers them as code does, so it is written by who writes that. */
const AGENTS: Gated[] = [
  { id: 'skills', label: 'Skills', icon: 'fa-solid fa-graduation-cap', content: <Skills />, needs: 'spaceCode' }
];

const FOOTER: Gated[] = [
  { id: 'runtime', label: 'Runtime', icon: 'fa-solid fa-microchip', content: <Runtime />, needs: 'spaceCode' },
  {
    id: 'storage',
    label: 'Storage',
    icon: 'fa-solid fa-box-archive',
    content: <ServerStorage />,
    needs: 'spaceContent'
  }
];

/**
 * Everything of the space that runs on a server, opened on an overview — its building blocks and how they stand — with
 * a menu of them: what it builds (actions, functions), the data it keeps and reads, the keys it holds, what its agents are told,
 * and at the foot its runtime and the storage all of it takes. Whether the space HAS a server to run them is said once, above them all.
 */
const Server = () => {
  const [hasServerRendering] = useBuilderStore('hasServerRendering');
  const { may } = useSpaceAccess();
  const { actions: attention, runtimeErrors, storage } = useServerAttention();
  const { groups, footer } = useMemo(() => {
    const allowed = (sections: Gated[]) => sections.filter(section => may(section.needs));
    const build = allowed(BUILD);
    const data = allowed(DATA);
    const keys = allowed(KEYS);
    const agents = allowed(AGENTS);
    const foot = allowed(FOOTER);
    const ids = new Set([...build, ...data, ...keys, ...agents, ...foot].map(section => section.id));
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
                label={`${String(attention.count)} ${attention.count === 1 ? 'action' : 'actions'} to check`}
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
        { label: 'Keys', sections: keys },
        { label: 'Agents', sections: agents }
      ].filter(group => group.sections.length > 0),
      footer: foot.map(section => ({
        ...section,
        mark:
          section.id === 'storage' ? (
            storage && <AttentionMark count={storage.count} tone={storage.tone} label={storage.label} />
          ) : (
            <AttentionMark
              count={runtimeErrors}
              tone="danger"
              label={`The runtime stopped with an error in ${String(runtimeErrors)} ${runtimeErrors === 1 ? 'environment' : 'environments'}`}
            />
          )
      }))
    };
  }, [may, attention, runtimeErrors, storage]);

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
              <b className="font-semibold">No server-rendered deployment.</b> Until you publish to a domain that Plitzi
              serves, actions do nothing and connectors only work in this preview.
            </span>
          </Notice>
        )
      }
    />
  );
};

export default Server;
