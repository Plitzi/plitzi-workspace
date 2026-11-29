import { actionTriggers, isActionEnabled, validateActionDocument } from '@plitzi/sdk-shared/actions';

import type { ActionEvent, ElementInteraction, SpaceAction } from '@plitzi/sdk-shared';
import type { StatusTone } from '@pmodules/App/components/StatusBadge';

/** What starts an action, as a person says it — one entry per kind of trigger. */
export const TRIGGER_TITLES: Record<string, string> = {
  call: 'When a page calls it',
  webhook: 'When a webhook arrives',
  schedule: 'On a schedule',
  later: 'When another run set it for later',
  render: 'While a page renders'
};

/** The icon of each kind of trigger, the same wherever an action is listed. */
export const TRIGGER_ICONS: Record<string, string> = {
  call: 'fa-solid fa-hand-pointer',
  webhook: 'fa-solid fa-link',
  schedule: 'fa-regular fa-clock',
  later: 'fa-solid fa-hourglass-half',
  render: 'fa-regular fa-file-lines'
};

/** What starts it, in words: one way in by its title, several by how many. */
export const startsOf = (action: SpaceAction): { label: string; icon: string } => {
  const kinds = [...new Set(actionTriggers(action.document).map(node => node.action))];
  const first = kinds.at(0);
  if (first === undefined) {
    return { label: 'Nothing starts it yet', icon: 'fa-solid fa-circle-minus' };
  }

  return {
    label: kinds.length === 1 ? (TRIGGER_TITLES[first] ?? first) : `${String(kinds.length)} ways in`,
    icon: TRIGGER_ICONS[first] ?? 'fa-solid fa-bolt'
  };
};

/** Each action's newest run among the events read — the list asks for the newest page of them. */
export const lastRunByAction = (events: readonly ActionEvent[]): Map<string, ActionEvent> => {
  const last = new Map<string, ActionEvent>();
  events.forEach(event => {
    const known = last.get(event.actionId);
    if (!known || known.createdAt < event.createdAt) {
      last.set(event.actionId, event);
    }
  });

  return last;
};

/** Whether a run went through, in a word. */
export const runFailed = (event: ActionEvent): boolean => event.refused || event.status !== 'completed';

export type ActionHealth = 'fix' | 'failed' | 'look' | 'off' | 'on';

/** The health that asks for a look: what a list counts, a filter narrows to and a menu marks. */
export const NEEDS_LOOK: readonly ActionHealth[] = ['fix', 'failed', 'look'];

/**
 * Where an action stands, as its list says it: a document that would not save is the first thing to say, then a last
 * run that did not go through, then what its check warns of — it saves and runs, and probably not as meant; otherwise
 * whether it is switched on. Never "ready": what only the server's check finds — a credential it names that is not
 * there — is said where the action is opened.
 */
export const healthOf = (action: SpaceAction, lastRun: ActionEvent | undefined): ActionHealth => {
  const report = validateActionDocument(action.document);
  if (!report.valid) {
    return 'fix';
  }

  if (lastRun && runFailed(lastRun)) {
    return 'failed';
  }

  if (report.warnings.length > 0) {
    return 'look';
  }

  return isActionEnabled(action.document) ? 'on' : 'off';
};

export const HEALTH: Record<ActionHealth, { label: string; tone: StatusTone }> = {
  fix: { label: 'Needs a fix', tone: 'danger' },
  failed: { label: 'Last run failed', tone: 'caution' },
  look: { label: 'To look at', tone: 'caution' },
  off: { label: 'Off', tone: 'neutral' },
  on: { label: 'On', tone: 'success' }
};

/**
 * Where an issue is, as a person reads it: the step's own title for a path into one (`nodes.<id>.params.to`), never its
 * id; the path itself for anything else, or nothing for the action as a whole.
 */
export const issueWhere = (path: string, nodes: Readonly<Record<string, ElementInteraction>>): string => {
  const [root, id] = path.split('.');
  if (root === 'nodes' && Object.hasOwn(nodes, id)) {
    const node = nodes[id];

    return node.title.trim() || node.action;
  }

  return path;
};

/** Each step's worst issue, by its id, off the paths a report names (`nodes.<id>.…`) — for its row in the flow's list. */
export const issuesByStep = (
  errors: readonly { path: string }[],
  warnings: readonly { path: string }[]
): Record<string, 'danger' | 'warning'> => {
  const byStep: Record<string, 'danger' | 'warning'> = {};
  const mark = (path: string, level: 'danger' | 'warning') => {
    const [root, id] = path.split('.');
    if (root === 'nodes' && id && byStep[id] !== 'danger') {
      byStep[id] = level;
    }
  };
  warnings.forEach(issue => mark(issue.path, 'warning'));
  errors.forEach(issue => mark(issue.path, 'danger'));

  return byStep;
};
