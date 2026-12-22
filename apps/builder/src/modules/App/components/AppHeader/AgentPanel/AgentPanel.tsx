import Select from '@plitzi/plitzi-ui/Select';
import clsx from 'clsx';
import { useCallback, useState } from 'react';

import ViewTabs from '@pmodules/App/components/ViewTabs';

import { AGENTS, agentSteps, isAgentId, SPACE_NAME } from './agentSteps';
import AgentLine from './components/AgentLine';
import AgentSettings from './components/AgentSettings';
import SpaceNamed from './components/SpaceNamed';
import { keepChoice, readChoice, TABS, WAYS } from './helpers';

import type { AgentSpace } from './agentSteps';
import type { AgentChoice, AgentTab, Way } from './helpers';

type WayButtonProps = { id: Way; label: string; active: boolean; onChoose: (way: Way) => void };

const WayButton = ({ id, label, active, onChoose }: WayButtonProps) => {
  const handleClick = useCallback(() => onChoose(id), [id, onChoose]);

  return (
    <button
      type="button"
      aria-pressed={active}
      className={clsx(
        'focus-visible:ring-primary-500 grow cursor-pointer rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2',
        { 'bg-ui-panel text-ui-fg shadow-sm': active, 'text-ui-fg-subtle hover:text-ui-fg': !active }
      )}
      onClick={handleClick}
    >
      {label}
    </button>
  );
};

/**
 * Working on this space with an AI agent — Claude Code, OpenCode, Gemini CLI or Codex. The agent and the way — as a
 * collaborator over the MCP, or on the person's computer with the CLI — are chosen above the two tabs they change: what
 * to set up once (this space's address written in) and what to tell the agent, each a line to copy. How its changes
 * show in this builder is neither's: its settings open from the gear, for any agent and either way.
 */
const AgentPanel = (space: AgentSpace) => {
  // Read once, as the panel opens: the agent, the way and the tab chosen last.
  const [choice, setChoice] = useState<AgentChoice>(readChoice);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const ways = agentSteps(space, choice.agent);
  // A deployment with no MCP server offers the computer alone.
  const offered = WAYS.filter(each => each.id === 'local' || ways.collaborator);
  const way = offered.some(each => each.id === choice.way) ? choice.way : 'local';
  const steps = (way === 'collaborator' ? ways.collaborator : undefined) ?? ways.local;
  const chosen = WAYS.find(each => each.id === way);

  const choose = useCallback((next: Partial<AgentChoice>) => {
    setChoice(previous => {
      const kept = { ...previous, ...next };
      keepChoice(kept);

      return kept;
    });
  }, []);

  const handleAgent = useCallback(
    (value: string) => {
      if (isAgentId(value)) {
        choose({ agent: value });
      }
    },
    [choose]
  );

  const handleWay = useCallback((next: Way) => choose({ way: next }), [choose]);

  const handleTab = useCallback((tab: AgentTab) => choose({ tab }), [choose]);

  const handleSettings = useCallback(() => setSettingsOpen(open => !open), []);

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-violet-500 to-fuchsia-500 text-white">
          <i className="fa-solid fa-wand-magic-sparkles text-sm" />
        </span>
        <div className="flex min-w-0 grow flex-col">
          <span className="text-ui-fg text-sm font-semibold">{settingsOpen ? 'Agent settings' : 'AI agent'}</span>
          <span className="text-ui-fg-subtle truncate text-xs">
            {settingsOpen && 'How any agent’s changes appear here'}
            {!settingsOpen && <SpaceNamed words={`On ${SPACE_NAME}`} name={space.name} />}
          </span>
        </div>
        {!settingsOpen && (
          <div className="w-36 shrink-0">
            <Select size="xs" aria-label="Agent" value={choice.agent} onChange={handleAgent}>
              {AGENTS.map(each => (
                <option key={each.id} value={each.id}>
                  {each.label}
                </option>
              ))}
            </Select>
          </div>
        )}
        <button
          type="button"
          aria-label="Settings"
          aria-pressed={settingsOpen}
          title={settingsOpen ? 'Back to the setup' : 'How its changes appear here'}
          className={clsx(
            'focus-visible:ring-primary-500 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border outline-none focus-visible:ring-2',
            {
              'border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-500/15 dark:text-primary-300':
                settingsOpen,
              'border-ui-line text-ui-fg-subtle hover:text-ui-fg hover:bg-ui-hover': !settingsOpen
            }
          )}
          onClick={handleSettings}
        >
          <i className={clsx('fa-solid text-xs', { 'fa-xmark': settingsOpen, 'fa-gear': !settingsOpen })} />
        </button>
      </div>
      {settingsOpen && <AgentSettings />}
      {!settingsOpen && (
        <>
          <div className="flex flex-col gap-1.5">
            {offered.length > 1 && (
              <div className="bg-ui-raised flex rounded-lg p-0.5" role="group" aria-label="How it works on the space">
                {offered.map(each => (
                  <WayButton
                    key={each.id}
                    id={each.id}
                    label={each.label}
                    active={way === each.id}
                    onChoose={handleWay}
                  />
                ))}
              </div>
            )}
            {chosen && <span className="text-ui-fg-subtle text-[11px] leading-snug">{chosen.says}</span>}
          </div>
          <div className="border-ui-line flex flex-col gap-4 border-t pt-4">
            <ViewTabs
              tabs={TABS}
              selected={choice.tab}
              onSelect={handleTab}
              label="Set it up, or see what to tell it"
            />
            {choice.tab === 'setup' &&
              steps.setup.map((line, index) => (
                <AgentLine key={line.id} line={line} space={space.name} step={index + 1} />
              ))}
            {choice.tab === 'setup' && steps.instead && (
              <>
                <div className="text-ui-fg-subtle flex items-center gap-3 text-[11px]">
                  <span className="border-ui-line grow border-t" />
                  or, instead of these steps
                  <span className="border-ui-line grow border-t" />
                </div>
                <AgentLine line={steps.instead} space={space.name} />
              </>
            )}
            {choice.tab === 'setup' && way === 'local' && (
              <span className="text-ui-fg-subtle text-[11px] leading-snug">
                Use one way at a time: while the space is out as a project, any change made here or over MCP means it
                has to pull before it can push.
              </span>
            )}
            {choice.tab === 'prompts' &&
              steps.prompts.map(line => <AgentLine key={line.id} line={line} space={space.name} />)}
          </div>
        </>
      )}
    </div>
  );
};

export default AgentPanel;
