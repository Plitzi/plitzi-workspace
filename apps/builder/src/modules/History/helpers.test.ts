import { CombinedGraphQLErrors } from '@apollo/client/core';
import { describe, expect, it } from 'vitest';

import {
  activityRows,
  authorLabel,
  detailedEntries,
  emptyDescription,
  eventIcon,
  eventLabel,
  formatValue,
  groupChanges,
  groupLines,
  groupRange,
  groupReasons,
  groupThreads,
  rolledBackMessage,
  offeredRestores,
  restorableIds,
  restoredMessage,
  restoreRefusalOf,
  peopleOf,
  placeSnapshots,
  rowKey,
  snapshotLabel
} from './helpers';

import type { ActivityEvent, ChangeGroup, ChangeRecord, TimelineRow } from './helpers';
import type { AccessActivity, ActionActivity, PublishActivity } from '@plitzi/sdk-shared/activity';
import type { TSnapshotMarker } from '@plitzi/sdk-shared/network';

const change = (seq: number, at: number, overrides: Partial<ChangeRecord> = {}): ChangeRecord => ({
  kind: 'change',
  seq,
  at,
  document: 'schema',
  author: { userId: 1, name: 'Ana' },
  origin: 'builder',
  client: 'tab-1',
  batch: `b-${seq}`,
  entries: [],
  summary: `change ${seq}`,
  ...overrides
});

const publish = (at: number, overrides: Partial<PublishActivity> = {}): PublishActivity => ({
  kind: 'publish',
  at,
  author: { userId: 2, name: 'Bruno' },
  what: 'publish',
  environment: 'production',
  message: 'Space published to production by Bruno',
  ...overrides
});

const failure = (at: number, overrides: Partial<ActionActivity> = {}): ActionActivity => ({
  kind: 'action',
  at,
  actionId: 'signup',
  trigger: 'call',
  status: 'failed',
  runId: `run-${String(at)}`,
  error: 'SMTP down',
  ...overrides
});

const access = (at: number): AccessActivity => ({
  kind: 'access',
  at,
  author: { userId: 3, name: 'Carla' },
  action: 'space.guest.add',
  target: 'dan@example.com',
  role: 'editor',
  message: 'Carla gave dan@example.com access as editor'
});

const rowsOf = (groups: ChangeGroup[]) => groups.map(group => ({ type: 'group' as const, group }));

/** A row as a short word: `g<key>` a group, `r<revision>` a revision, `p`/`a` a publish or a failure. */
const word = (row: TimelineRow): string => {
  switch (row.type) {
    case 'group':
      return `g${row.group.key}`;
    case 'snapshot':
      return `r${String(row.snapshot.revision)}`;
    case 'event':
      return row.event.kind === 'publish' ? 'p' : 'a';
  }
};

const snapshot = (revision: number, publishedAt: number, upToSeq: number | null = null): TSnapshotMarker => ({
  revision,
  environment: 'main',
  description: `v${revision}`,
  publishedAt,
  upToSeq
});

describe('groupChanges', () => {
  it('reads a burst of saves by one person as one row, and splits on a pause or another author', () => {
    const groups = groupChanges([
      change(5, 200_000),
      change(4, 190_000),
      change(3, 100_000),
      change(2, 95_000, { origin: 'mcp', author: { userId: 1, name: 'Ana' } }),
      change(1, 94_000, { origin: 'mcp', author: { userId: 1, name: 'Ana' } })
    ]);

    expect(groups.map(group => group.changes.map(item => item.seq))).toEqual([[5, 4], [3], [2, 1]]);
  });

  it('keeps one request together however long it took', () => {
    const groups = groupChanges([change(2, 500_000, { batch: 'apply' }), change(1, 0, { batch: 'apply' })]);

    expect(groups).toHaveLength(1);
  });
});

describe('placeSnapshots', () => {
  it('draws a revision above the changes it includes, and an older one only once the timeline is over', () => {
    const groups = groupChanges([change(3, 300_000), change(2, 200_000, { client: 'tab-2' })]);
    const snapshots = [snapshot(2, 250_000), snapshot(1, 100_000)];

    const loading = placeSnapshots(rowsOf(groups), snapshots, false).map(word);
    const complete = placeSnapshots(rowsOf(groups), snapshots, true).map(word);

    expect(loading).toEqual(['g3', 'r2', 'g2']);
    expect(complete).toEqual(['g3', 'r2', 'g2', 'r1']);
  });

  it('draws no revision alone: a filter that matches nothing leaves the list empty', () => {
    expect(placeSnapshots([], [snapshot(2, 250_000), snapshot(1, 100_000)], true)).toEqual([]);
  });
});

describe('placeSnapshots, by the change a revision reaches', () => {
  // Several saves in one second: only the change number says which of them the revision includes.
  it('draws a revision right above the last change it includes, whatever the clock says', () => {
    const groups = groupChanges([
      change(3, 1000, { client: 'a' }),
      change(2, 1000, { client: 'b' }),
      change(1, 1000, { client: 'c' })
    ]);

    const rows = placeSnapshots(rowsOf(groups), [snapshot(1, 1000, 2)], false).map(word);

    expect(rows).toEqual(['g3', 'r1', 'g2', 'g1']);
  });
});

describe('authorLabel', () => {
  it('names an agent as the canvas does, a person by name, and nobody by the kind of writer', () => {
    expect(authorLabel(change(1, 1, { origin: 'mcp', client: 'Claude' }))).toBe('Claude · for Ana');
    expect(authorLabel(change(1, 1, { origin: 'mcp', client: 'Claude', author: { userId: null, name: '' } }))).toBe(
      'Claude · for a member'
    );
    expect(authorLabel(change(1, 1, { origin: 'builder', client: 'tab-1' }))).toBe('Ana');
    expect(
      authorLabel(change(1, 1, { origin: 'autofix', client: undefined, author: { userId: null, name: '' } }))
    ).toBe('Autofix');
  });
});

describe('groupReasons', () => {
  it('says why a row was made, each reason once, and nothing for saves nobody gave one for', () => {
    const group = {
      key: '3',
      changes: [change(3, 3, { reason: 'Spring launch' }), change(2, 2, { reason: 'Spring launch' }), change(1, 1)]
    };

    expect(groupReasons(group)).toEqual(['Spring launch']);
    expect(groupReasons({ key: '1', changes: [change(1, 1)] })).toEqual([]);
  });
});

describe('activityRows', () => {
  it('never groups saves across a publish or a failure between them', () => {
    const rows = activityRows([
      change(4, 200_000),
      publish(190_000),
      change(3, 180_000),
      failure(170_000),
      change(2, 160_000)
    ]);

    expect(rows.map(word)).toEqual(['g4', 'p', 'g3', 'a', 'g2']);
  });

  it('groups a burst of saves with nothing between them, as groupChanges does', () => {
    expect(activityRows([change(2, 10_000), change(1, 5_000)]).map(word)).toEqual(['g2']);
  });

  it('places a revision above a publish or a failure by date', () => {
    const rows = placeSnapshots(activityRows([publish(300_000), failure(100_000)]), [snapshot(5, 200_000)], false);

    expect(rows.map(word)).toEqual(['p', 'r5', 'a']);
  });
});

describe('emptyDescription', () => {
  it('says why a kind that is not a change found nothing beside a filter that reads changes alone', () => {
    expect(emptyDescription({ kinds: ['publish'], origin: 'mcp' })).toBe(
      'Made by and the selected element narrow to changes alone: choose Changes or All.'
    );
    expect(emptyDescription({ kinds: ['publish'] })).toBe('Nothing recorded matches them: widen a filter to see more.');
    expect(emptyDescription({})).toBe(
      'Every change saved from now on appears here, with what is published, the branches, the reviews and what fails.'
    );
  });
});

describe('peopleOf', () => {
  it('names everyone once, A to Z — never an action, which nobody did, nor somebody without a name', () => {
    const people = peopleOf([
      change(3, 3, { author: { userId: 1, name: 'Ana' } }),
      publish(2),
      failure(1),
      change(1, 1, { author: { userId: null, name: '' } })
    ]);

    expect(people).toEqual([
      { userId: 1, name: 'Ana' },
      { userId: 2, name: 'Bruno' }
    ]);
  });

  it('keeps who was read before, so a filter that hides their rows does not hide them', () => {
    expect(peopleOf([], [{ userId: 9, name: 'Zoe' }])).toEqual([{ userId: 9, name: 'Zoe' }]);
  });
});

describe('labels', () => {
  it('says a publish as its log says it, and a failure with where and why', () => {
    expect(eventLabel(publish(1))).toBe('Space published to production by Bruno');
    expect(eventLabel(failure(1))).toBe('Action signup failed: SMTP down');
    expect(eventLabel(failure(1, { environment: 'production' }))).toBe('Action signup failed on production: SMTP down');
    expect(
      eventLabel(failure(1, { status: 'refused', error: undefined, reason: 'maintenance', runId: undefined }))
    ).toBe('Action signup was refused: maintenance');
  });

  it('keys each row apart, two failures of one action included', () => {
    const events: ActivityEvent[] = [failure(1), failure(2), publish(1)];
    const keys = events.map(event => rowKey({ type: 'event', event }));

    expect(new Set(keys).size).toBe(3);
  });

  it('says how far a revision reaches, or that it predates the history', () => {
    expect(snapshotLabel(snapshot(4, 0, 50))).toBe('Revision 4 · “v4” · includes up to #50');
    expect(snapshotLabel(snapshot(1, 0))).toBe('Revision 1 · “v1” · published before this history');
  });

  it('numbers a row by the changes it covers', () => {
    expect(groupRange({ key: '50', changes: [change(50, 2), change(48, 1)] })).toBe('#48–50');
    expect(groupRange({ key: '7', changes: [change(7, 1)] })).toBe('#7');
  });
});

describe('groupLines and the detail', () => {
  const added = change(2, 2, {
    entries: [
      {
        kind: 'element',
        id: 'hero',
        op: 'add',
        after: { definition: { type: 'text', parentId: 'test', items: [] } }
      },
      {
        kind: 'element',
        id: 'test',
        op: 'update',
        before: { definition: { type: 'page', parentId: null, items: [] } },
        after: { definition: { type: 'page', parentId: null, items: ['hero'] } }
      }
    ]
  });
  const typed = (seq: number, content: string) =>
    change(seq, seq, {
      entries: [
        {
          kind: 'element',
          id: 'hero',
          op: 'update',
          before: { attributes: { content: '' }, definition: { type: 'text' } },
          after: { attributes: { content }, definition: { type: 'text' } }
        }
      ]
    });

  it('says each thing once, a burst of typing included', () => {
    expect(groupLines({ key: '4', changes: [typed(4, 'Hel'), typed(3, 'He'), added] })).toEqual([
      { text: 'Changed content of text “hero”', action: 'update', elementId: 'hero' },
      { text: 'Added text “hero” to page “test”', action: 'add', elementId: 'hero' }
    ]);
  });

  // The page gained a child and the child is new: both are said by the line, so neither has fields to list.
  it('lists only edits in the detail, not an add or a change to the tree', () => {
    expect(detailedEntries(added.entries)).toEqual([]);
    expect(detailedEntries(typed(3, 'He').entries).map(entry => entry.id)).toEqual(['hero']);
  });
});

describe('formatValue', () => {
  it('shows a value on one line, and cuts a long one', () => {
    expect(formatValue('Hi')).toBe('"Hi"');
    expect(formatValue(undefined)).toBe('undefined');
    expect(formatValue('x'.repeat(300))).toHaveLength(121);
  });
});

describe('restoring from a save', () => {
  const inPage = (id: string) => ({ id, attributes: {}, definition: { parentId: 'home', rootId: 'home' } });
  const save = change(9, 9, {
    entries: [
      { kind: 'element', id: 'hero', op: 'update', before: inPage('hero'), after: inPage('hero') },
      { kind: 'element', id: 'card', op: 'remove', before: inPage('card') },
      { kind: 'element', id: 'badge', op: 'add', after: inPage('badge') },
      { kind: 'element', id: 'home', op: 'update', before: { id: 'home', definition: {} }, after: {} },
      { kind: 'selector', id: 'h-hero', op: 'update', before: {}, after: {} }
    ]
  });

  it('offers what it changed or removed — never what it added, a page, nor a save kept without its values', () => {
    expect([...restorableIds(save)]).toEqual(['hero', 'card']);
    expect(restorableIds({ ...save, truncated: true }).size).toBe(0);
  });

  it('offers it once, on the first line about each element', () => {
    const lines = [
      { action: 'update' as const, text: 'Changed content of element “hero”', elementId: 'hero' },
      { action: 'update' as const, text: 'Changed classes of element “hero”', elementId: 'hero' },
      { action: 'remove' as const, text: 'Removed element “card”', elementId: 'card' },
      { action: 'add' as const, text: 'Added element “badge”', elementId: 'badge' }
    ];

    expect([...offeredRestores(save, lines)]).toEqual([0, 2]);
  });

  it('reads the server’s refusal, and nothing out of any other error', () => {
    const refusal = new CombinedGraphQLErrors({
      errors: [{ message: 'Its parent is gone too', extensions: { reason: 'ancestors-missing', missing: ['hero', 7] } }]
    });

    expect(restoreRefusalOf(refusal)).toEqual({
      reason: 'ancestors-missing',
      message: 'Its parent is gone too',
      missing: ['hero']
    });
    expect(restoreRefusalOf(new Error('offline'))).toBeUndefined();
    expect(restoreRefusalOf(new CombinedGraphQLErrors({ errors: [{ message: 'boom' }] }))).toBeUndefined();
  });

  it('says what came back, and what it left out and why', () => {
    expect(restoredMessage('hero', { updated: ['hero'], restored: [], skipped: [] })).toBe(
      '“hero” is as it was before that change.'
    );
    expect(
      restoredMessage('title', {
        updated: [],
        restored: ['hero', 'title', 'photo'],
        skipped: [{ id: 'badge', why: 'it is in the space again, elsewhere' }]
      })
    ).toBe('“title” is back, with “hero”, “photo”. “badge” was left out: it is in the space again, elsewhere.');
  });
});

describe('an access given or taken', () => {
  it('is its own row between saves, says who did what to whom, and names who gave it', () => {
    const rows = activityRows([change(2, 300), access(200), change(1, 100)]);

    expect(rows.map(row => row.type)).toEqual(['group', 'event', 'group']);
    expect(eventLabel(access(1))).toBe('Carla gave dan@example.com access as editor');
    expect(eventIcon(access(1))).toBe('fa-solid fa-user-shield');
    expect(peopleOf([access(1)])).toEqual([{ userId: 3, name: 'Carla' }]);
    expect(rowKey({ type: 'event', event: access(1) })).not.toBe(rowKey({ type: 'event', event: access(2) }));
  });
});

describe('groupThreads', () => {
  it('names the comment threads a row of saves answered, each once', () => {
    const group = {
      key: '3',
      changes: [change(3, 3, { threadId: 't1' }), change(2, 2, { threadId: 't1' }), change(1, 1)]
    };

    expect(groupThreads(group)).toEqual(['t1']);
  });
});

describe('rolledBackMessage', () => {
  it('says where the draft went back to, how many changes, and what it left', () => {
    expect(rolledBackMessage('change #12', { undone: 3, notUndone: [] })).toBe(
      'Draft rolled back to change #12: 3 changes taken back'
    );
    expect(rolledBackMessage('production r4', { undone: 0, notUndone: ['functions'] })).toBe(
      'Draft rolled back to production r4 · not taken back: functions'
    );
  });
});
