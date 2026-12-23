import Button from '@plitzi/plitzi-ui/Button';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import { use, useCallback, useMemo } from 'react';

import { skillsOf } from '@plitzi/sdk-shared/instructions';
import ActionsContext from '@pmodules/Actions/ActionsContext';
import { healthOf, lastRunByAction, NEEDS_LOOK } from '@pmodules/Actions/helpers';
import { ACTION_RUNS_READ } from '@pmodules/Actions/useActionsAttention';
import BlockCard from '@pmodules/App/components/BlockCard';
import Checklist from '@pmodules/App/components/Checklist';
import ReadFailed from '@pmodules/App/components/ReadFailed';
import { ViewNavContext } from '@pmodules/App/components/ViewNav';
import ViewPage from '@pmodules/App/components/ViewPage';
import ConnectorsContext from '@pmodules/Connectors/ConnectorsContext';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import useGraphQL from '@pmodules/Network/hooks/useGraphQL';

import RecentRuns from './components/RecentRuns';
import { plural, stateOf, storageState } from './helpers';
import { percentOf } from '../ServerStorage/helpers';

import type { ChecklistStep } from '@pmodules/App/components/Checklist';

export type ServerOverviewProps = {
  /** The sections this person may open: a block of one they may not is not shown. */
  sections: ReadonlySet<string>;
};

const RUNS_SHOWN = 6;

/**
 * Where Server opens: what the space's server does, as its building blocks — each with how many there are and how they
 * stand, and the way into it — the few steps to a first action while there is none that ran, and the newest runs.
 */
const ServerOverview = ({ sections }: ServerOverviewProps) => {
  const { open } = use(ViewNavContext);
  const { actions } = use(ActionsContext);
  const { connectors } = use(ConnectorsContext);
  const { webId } = useBuilderNetwork();
  const { data: events = [], ...eventsRead } = useGraphQL(
    sections.has('actions') ? 'SpaceActionEvents' : null,
    data => data?.SpaceActionEvents.edges,
    {
      pageSize: ACTION_RUNS_READ
    }
  );
  const { data: credentials = [], ...credentialsRead } = useGraphQL(
    sections.has('credentials') ? 'SpaceCredentials' : null,
    data => data?.SpaceCredentials.edges
  );
  const { data: functions, ...functionsRead } = useGraphQL(
    sections.has('functions') ? 'SpaceFunctions' : null,
    answer => answer?.SpaceFunctions
  );
  const { data: dataDraft, ...dataRead } = useGraphQL(
    sections.has('data') ? 'SpaceData' : null,
    answer => answer?.SpaceData
  );
  const { data: storage, ...storageRead } = useGraphQL(
    sections.has('storage') ? 'SpaceStorage' : null,
    answer => answer?.SpaceStorage
  );
  const { data: skillCount = 0, ...skillsRead } = useGraphQL(
    sections.has('skills') ? 'SpaceInstructions' : null,
    answer => answer && skillsOf(answer.SpaceInstructions.files).length
  );
  // Counted as none, what could not be read said that the space has nothing on the server.
  const unread = [eventsRead, credentialsRead, functionsRead, dataRead, storageRead, skillsRead].filter(
    ({ error }) => error !== undefined
  );
  const [hidden, setHidden] = useStorage<boolean>(`builder-state.serverStartHere.${String(webId)}`, false);

  const list = useMemo(() => Object.values(actions), [actions]);
  const names = useMemo(() => new Map(list.map(action => [action.identifier, action.name])), [list]);
  const lastRuns = useMemo(() => lastRunByAction(events), [events]);
  const newest = useMemo(() => [...events].sort((a, b) => b.createdAt - a.createdAt), [events]);
  const needLook = list.filter(action => NEEDS_LOOK.includes(healthOf(action, lastRuns.get(action.identifier))));
  const functionCount = (functions?.manifest?.tasks.length ?? 0) + (functions?.manifest?.routes.length ?? 0);
  const dataFiles = Object.keys(dataDraft?.files ?? {}).length;
  const connectorCount = Object.keys(connectors).length;

  const handleOpen = useCallback((id: string) => open(id), [open]);
  const handleOpenActions = useCallback(() => open('actions'), [open]);
  const handleOpenCredentials = useCallback(() => open('credentials'), [open]);
  const handleReadAgain = () => Promise.all(unread.map(({ mutate }) => mutate()));
  const handleHide = useCallback(() => setHidden(true), [setHidden]);

  const steps: ChecklistStep[] = [
    {
      id: 'action',
      label: 'Create an action',
      how: 'In Actions, press New action. Choose what starts it, then the steps the server runs.',
      done: list.length > 0,
      doneWith: list.at(0)?.name,
      action: (
        <Button size="xs" onClick={handleOpenActions}>
          Open Actions
        </Button>
      )
    },
    {
      id: 'run',
      label: 'See it run',
      how: 'Open the action and press Test run to see every step and its result.',
      done: events.length > 0,
      doneWith: newest.at(0) ? names.get(newest[0].actionId) : undefined,
      action: (
        <Button size="xs" onClick={handleOpenActions}>
          Open Actions
        </Button>
      )
    },
    {
      id: 'credential',
      label: 'Save a key for another service',
      how: 'A credential stores a key or a password, encrypted. The steps of an action can use it, and pages never see it.',
      done: credentials.length > 0,
      doneWith: credentials.at(0)?.name,
      action: (
        <Button size="xs" onClick={handleOpenCredentials}>
          Open Credentials
        </Button>
      )
    }
  ].filter(step => (step.id === 'credential' ? sections.has('credentials') : sections.has('actions')));
  const showStart = !hidden && steps.some(step => !step.done);

  return (
    <ViewPage
      title="Server"
      description="What your site does on the server: answer a form, store data, connect to other services or run on a schedule. A simple website needs none of it."
    >
      {unread.length > 0 && <ReadFailed what="Part of what your server has" onRetry={handleReadAgain} />}
      {showStart && unread.length === 0 && (
        <Checklist
          id="start-here"
          title="Start here"
          description="Create your first action and see it run."
          steps={steps}
          onHide={handleHide}
        />
      )}
      <div className="@container">
        <div className="grid gap-3 @xl:grid-cols-2 @4xl:grid-cols-3">
          {sections.has('actions') && (
            <BlockCard
              id="actions"
              title="Actions"
              icon="fa-solid fa-bolt"
              iconClassName="bg-primary-50 text-primary-600 dark:bg-primary-400/15 dark:text-primary-300"
              count={list.length}
              description="Steps that run when a page calls them, a service sends something or at a set time."
              state={
                needLook.length > 0
                  ? { label: `${plural(needLook.length, 'needs', 'need')} attention`, tone: 'caution' }
                  : stateOf(list.length, 'None yet', 'No recent failures')
              }
              onOpen={handleOpen}
            />
          )}
          {sections.has('functions') && (
            <BlockCard
              id="functions"
              title="Functions"
              icon="fa-solid fa-code"
              iconClassName="bg-ui-hover text-ui-fg-muted"
              count={functionCount}
              description="Your own code for what the steps cannot do: tasks that actions run, and HTTP routes."
              state={stateOf(functionCount, 'None yet', plural(functionCount, 'task or route', 'tasks and routes'))}
              onOpen={handleOpen}
            />
          )}
          {sections.has('data') && (
            <BlockCard
              id="data"
              title="Data"
              icon="fa-solid fa-database"
              iconClassName="bg-sky-50 text-sky-700 dark:bg-sky-400/10 dark:text-sky-300"
              count={dataFiles}
              description="JSON files that your pages read, such as products or opening hours."
              state={stateOf(dataFiles, 'None yet', plural(dataFiles, 'file', 'files'))}
              onOpen={handleOpen}
            />
          )}
          {sections.has('connectors') && (
            <BlockCard
              id="connectors"
              title="Connectors"
              icon="fa-solid fa-plug"
              iconClassName="bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
              count={connectorCount}
              description="External services that your pages read from, such as a CMS or a store."
              state={stateOf(connectorCount, 'None yet', plural(connectorCount, 'service', 'services'))}
              onOpen={handleOpen}
            />
          )}
          {sections.has('credentials') && (
            <BlockCard
              id="credentials"
              title="Credentials"
              icon="fa-solid fa-key"
              iconClassName="bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
              count={credentials.length}
              description="Encrypted keys and passwords for other services. Actions and connectors use them, and pages never see them."
              state={stateOf(credentials.length, 'None yet', plural(credentials.length, 'kept', 'kept'))}
              onOpen={handleOpen}
            />
          )}
          {sections.has('skills') && (
            <BlockCard
              id="skills"
              title="Skills"
              icon="fa-solid fa-graduation-cap"
              iconClassName="bg-violet-50 text-violet-700 dark:bg-violet-400/10 dark:text-violet-300"
              count={skillCount}
              description="How you want AI agents to work on this space, in your own words."
              state={stateOf(skillCount, 'None yet', plural(skillCount, 'skill', 'skills'))}
              onOpen={handleOpen}
            />
          )}
          {sections.has('storage') && storage && (
            <BlockCard
              id="storage"
              title="Storage"
              icon="fa-solid fa-box-archive"
              iconClassName="bg-ui-hover text-ui-fg-muted"
              count={storage.included > 0 ? `${String(percentOf(storage))}%` : null}
              description="What Plitzi keeps of your functions, runtime and data, and old versions to clean up."
              state={storageState(storage)}
              onOpen={handleOpen}
            />
          )}
        </div>
      </div>
      {sections.has('actions') && (
        <RecentRuns events={newest.slice(0, RUNS_SHOWN)} names={names} onOpenActions={handleOpenActions} />
      )}
    </ViewPage>
  );
};

export default ServerOverview;
