import { describe, expect, it } from 'vitest';

import { filtersOf, matchesFilter } from './components/ActionList/helpers';
import { healthOf, issueWhere, lastRunByAction, startsOf } from './helpers';

import type { ActionEvent, ElementInteraction, SpaceAction } from '@plitzi/sdk-shared';

const node = (id: string, type: ElementInteraction['type'], action: string, extra: Partial<ElementInteraction> = {}) =>
  ({ id, type, action, title: '', enabled: true, params: {}, ...extra }) as ElementInteraction;

const actionOf = (identifier: string, nodes: ElementInteraction[]): SpaceAction =>
  ({
    identifier,
    name: identifier,
    document: { name: identifier, nodes: Object.fromEntries(nodes.map(each => [each.id, each])) }
  }) as SpaceAction;

const run = (actionId: string, createdAt: number, status: ActionEvent['status'] = 'completed'): ActionEvent => ({
  id: `${actionId}-${String(createdAt)}`,
  actionId,
  trigger: 'call',
  status,
  refused: false,
  steps: [],
  createdAt
});

// The list said only "Disabled" or nothing: whether an action worked, failed last or could not save was a click away.
describe('where an action stands', () => {
  it('keeps each action’s newest run, whatever order they came in', () => {
    const last = lastRunByAction([run('a', 1), run('a', 3), run('b', 2), run('a', 2)]);

    expect(last.get('a')?.createdAt).toBe(3);
    expect(last.get('b')?.createdAt).toBe(2);
  });

  it('says a failed last run before saying it is on, and one switched off as off', () => {
    const access = { params: { access: 'session' } };
    const on = actionOf('on', [node('t', 'trigger', 'call', access)]);
    const off = actionOf('off', [node('t', 'trigger', 'call', { ...access, enabled: false })]);
    const broken = actionOf('broken', [node('t', 'trigger', 'call')]);

    expect(healthOf(on, undefined)).toBe('on');
    expect(healthOf(on, run('on', 1, 'failed'))).toBe('failed');
    expect(healthOf(off, undefined)).toBe('off');
    // One that would not save says so before anything else: a run of it can only fail.
    expect(healthOf(broken, run('broken', 1))).toBe('fix');
  });

  // An action open to anyone saved and ran, and its warning was seen only by opening it: the list said "On".
  it('says what its check warns of, so a warning is never found only by opening the action', () => {
    const open = actionOf('open', [node('t', 'trigger', 'call', { params: { access: 'public' } })]);

    expect(healthOf(open, undefined)).toBe('look');
    expect(filtersOf([open], new Map([['open', 'look' as const]])).map(filter => filter.value)).toContain('attention');
  });

  it('says what starts it in words, and how many ways when there are several', () => {
    expect(startsOf(actionOf('a', [node('t', 'trigger', 'schedule')])).label).toBe('On a schedule');
    expect(startsOf(actionOf('a', [node('t', 'trigger', 'call'), node('w', 'trigger', 'webhook')])).label).toBe(
      '2 ways in'
    );
    expect(startsOf(actionOf('a', [])).label).toBe('Nothing starts it yet');
  });

  it('names the step an issue is in by its title, never its id', () => {
    const nodes = { abc123: node('abc123', 'task', 'email.send', { title: 'Tell the visitor' }) };

    expect(issueWhere('nodes.abc123.params.to', nodes)).toBe('Tell the visitor');
    expect(issueWhere('nodes.unknown.params.to', nodes)).toBe('nodes.unknown.params.to');
    expect(issueWhere('', nodes)).toBe('');
  });

  it('offers only the filters that hold any, counted, and narrows by each', () => {
    const page = actionOf('page', [node('t', 'trigger', 'call')]);
    const hook = actionOf('hook', [node('t', 'trigger', 'webhook')]);
    const health = new Map([
      ['page', 'failed' as const],
      ['hook', 'on' as const]
    ]);
    const filters = filtersOf([page, hook], health);

    expect(filters.map(filter => [filter.value, filter.count])).toEqual([
      ['all', 2],
      ['attention', 1],
      ['trigger:call', 1],
      ['trigger:webhook', 1]
    ]);
    expect(matchesFilter(page, 'failed', 'attention')).toBe(true);
    expect(matchesFilter(hook, 'on', 'trigger:call')).toBe(false);
  });
});
