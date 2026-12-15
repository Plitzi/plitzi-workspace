import { isAgentId } from './agentSteps';

import type { AgentId } from './agentSteps';

/** How the agent works on the space: joined here over the MCP, or on the person's computer with the CLI. */
export type Way = 'collaborator' | 'local';

export const WAYS: { id: Way; label: string; says: string }[] = [
  {
    id: 'collaborator',
    label: 'As a collaborator',
    says: 'It edits this space over Plitzi’s MCP server, signed in as you — you watch each change here, as it makes it.'
  },
  {
    id: 'local',
    label: 'On your computer',
    says: 'It works on this space as a project with the Plitzi CLI: a pull brings in what changed here, a push sends its work back as the draft.'
  }
];

/**
 * What the panel shows: what to set up once — the way chosen there —, what to tell the agent that way, and how its
 * changes show in this builder, whichever way they came.
 */
export type AgentTab = 'setup' | 'prompts' | 'settings';

export const TABS: { id: AgentTab; label: string; icon: string }[] = [
  { id: 'setup', label: 'Set up', icon: 'fa-solid fa-plug' },
  { id: 'prompts', label: 'Prompts', icon: 'fa-regular fa-comment' },
  { id: 'settings', label: 'Settings', icon: 'fa-solid fa-sliders' }
];

const isTab = (value: unknown): value is AgentTab => TABS.some(tab => tab.id === value);

/** Where the agent, the way and the tab last chosen are kept, for this browser alone: read and written softly. */
const CHOICE_KEY = 'plitzi-builder-agent-panel';

export type AgentChoice = { agent: AgentId; way: Way; tab: AgentTab };

/** The choice kept, each part checked: what is missing or unknown is the first offered. */
export const readChoice = (): AgentChoice => {
  let kept: unknown = {};
  try {
    kept = JSON.parse(window.localStorage.getItem(CHOICE_KEY) ?? '{}');
  } catch {
    // Nothing readable kept: the panel opens on its first choices.
  }

  const part = (key: keyof AgentChoice): unknown =>
    typeof kept === 'object' && kept !== null ? (Reflect.get(kept, key) as unknown) : undefined;
  const agent = part('agent');
  const tab = part('tab');

  return {
    agent: isAgentId(agent) ? agent : 'claude',
    way: part('way') === 'local' ? 'local' : 'collaborator',
    tab: isTab(tab) ? tab : 'setup'
  };
};

export const keepChoice = (choice: AgentChoice) => {
  try {
    window.localStorage.setItem(CHOICE_KEY, JSON.stringify(choice));
  } catch {
    // A browser that keeps nothing asks again next time: nothing is lost but the choice.
  }
};
