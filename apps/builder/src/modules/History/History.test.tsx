import { fireEvent, render, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import useRevealElement from '@pmodules/Builder/hooks/useRevealElement';

import ActivityFocusContext from './ActivityFocusContext';
import History from './History';
import useSpaceActivity from './hooks/useSpaceActivity';

import type { ChangeRecord } from './helpers';
import type { PublishActivity } from '@plitzi/sdk-shared/activity';

vi.mock('./hooks/useSpaceActivity', () => ({ default: vi.fn() }));
vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@pmodules/Builder/hooks/useRevealElement', () => ({ default: vi.fn() }));
vi.mock('@pmodules/Builder/helpers/elementChain', () => ({ chainOf: () => ({ rootId: 'home', ancestors: ['home'] }) }));

const reveal = vi.fn();

const agentEdit: ChangeRecord = {
  kind: 'change',
  seq: 2,
  at: Date.UTC(2026, 8, 23, 12),
  document: 'schema',
  author: { userId: 1, name: 'Ana' },
  origin: 'mcp',
  reason: 'Say hello on the hero',
  batch: 'apply-1',
  summary: 'Updated element hero',
  entries: [
    {
      kind: 'element',
      id: 'hero',
      op: 'update',
      before: { attributes: { content: 'Hi' } },
      after: { attributes: { content: 'Hello' } }
    }
  ]
};

const { reason: _reason, ...withoutReason } = agentEdit;

// A person's edit in the builder: nobody asked an agent for it, so it carries no reason.
const personEdit: ChangeRecord = {
  ...withoutReason,
  seq: 1,
  at: Date.UTC(2026, 8, 22, 12),
  origin: 'builder',
  client: 'tab-1',
  batch: 'request-1',
  summary: 'Added element card',
  entries: [{ kind: 'element', id: 'card', op: 'add', after: {} }]
};

const published: PublishActivity = {
  kind: 'publish',
  at: Date.UTC(2026, 8, 22, 18),
  author: { userId: 2, name: 'Bruno' },
  what: 'publish',
  environment: 'production',
  message: 'Space published to production by Bruno',
  reason: 'The client approved the spring menu'
};

const timeline = (overrides: Partial<ReturnType<typeof useSpaceActivity>> = {}) =>
  vi.mocked(useSpaceActivity).mockReturnValue({
    items: [agentEdit, published, personEdit],
    snapshots: [
      { revision: 4, environment: 'main', description: 'Launch', publishedAt: Date.UTC(2026, 8, 23), upToSeq: 1 }
    ],
    complete: true,
    loading: false,
    error: undefined,
    loadMore: vi.fn(),
    refresh: vi.fn(),
    ...overrides
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useRevealElement).mockReturnValue(reveal);
  // Only the two keys the panel reads: the selected element, and the flat map a link checks the element against.
  vi.mocked(useBuilderStore).mockImplementation(((key: string) =>
    key === 'schema.flat' ? [{ hero: {} }] : ['hero']) as unknown as typeof useBuilderStore);
  timeline();
});

describe('History', () => {
  it('lists who changed what, newest first, with a published revision marked between the changes it splits', () => {
    const { container, getByRole, getByText } = render(<History />);
    const text = container.textContent;

    expect(within(getByRole('list')).getByText('Agent')).toBeTruthy();
    expect(getByText('Changed content of element “hero”')).toBeTruthy();
    // Why an agent made it, as the agent said what the person asked for.
    expect(getByText('Say hello on the hero')).toBeTruthy();
    expect(getByText('Version 4 · “Launch” · includes up to #1')).toBeTruthy();
    expect(within(getByRole('list')).getByText('#2')).toBeTruthy();
    expect(text.indexOf('Changed content of element “hero”')).toBeLessThan(text.indexOf('Version 4'));
    expect(text.indexOf('Version 4')).toBeLessThan(text.indexOf('Added element “card”'));
  });

  it('unfolds a change into each field before and after, and takes someone to the element it touched', () => {
    const { getByRole, getByText } = render(<History />);

    fireEvent.click(getByText('Changed content of element “hero”'));

    expect(getByText('attributes.content:')).toBeTruthy();
    expect(getByText('"Hi"')).toBeTruthy();
    expect(getByText('"Hello"')).toBeTruthy();

    fireEvent.click(getByRole('button', { name: 'Changed content of element “hero”' }));

    expect(reveal).toHaveBeenCalledWith({ id: 'hero', rootId: 'home', ancestors: ['home'] });
  });

  // A merge was one change of whoever merged: who made what on the branch was lost with the branch.
  it('unfolds a merge into the branch’s changes, each by whoever made it there', () => {
    const merge: ChangeRecord = {
      ...personEdit,
      seq: 3,
      author: { userId: 2, name: 'Bruno' },
      reason: 'Merge of the branch menu',
      inherits: {
        branch: 'menu',
        more: 1,
        changes: [
          {
            seq: 7,
            at: Date.UTC(2026, 8, 21, 9),
            author: { userId: 1, name: 'Ana' },
            origin: 'builder',
            summary: 'Added element card'
          },
          {
            seq: 8,
            at: Date.UTC(2026, 8, 21, 10),
            author: { userId: 1, name: 'Ana' },
            origin: 'mcp',
            client: 'Claude',
            reason: 'Name the card',
            summary: 'Updated element card\nUpdated element hero'
          }
        ]
      }
    };
    timeline({ items: [merge], snapshots: [] });
    const { getByText } = render(<History />);

    fireEvent.click(getByText('Added element “card”'));

    expect(getByText('From the branch menu: 3 changes')).toBeTruthy();
    expect(getByText('1 earlier change was not kept')).toBeTruthy();
    expect(getByText(': Updated element card')).toBeTruthy();
    expect(getByText('— “Name the card”', { exact: false })).toBeTruthy();
  });

  it('says what went out between the changes, and who published it', () => {
    const { container, getByText } = render(<History />);
    const text = container.textContent;

    expect(getByText('Space published to production by Bruno')).toBeTruthy();
    expect(text.indexOf('Changed content of element “hero”')).toBeLessThan(text.indexOf('Space published'));
    expect(text.indexOf('Space published')).toBeLessThan(text.indexOf('Added element “card”'));
    // Why it went out, as whoever published it said it.
    expect(getByText('The client approved the spring menu')).toBeTruthy();
  });

  it('narrows to an element’s changes since a comment, when a thread asks, until cleared', async () => {
    timeline();
    const { getByText, getByRole } = render(
      <ActivityFocusContext
        value={{
          focus: { entityId: 'hero', since: 42, label: 'Changes to “Hero” since the comment', count: 1 },
          focusOn: vi.fn()
        }}
      >
        <History />
      </ActivityFocusContext>
    );

    expect(getByText('Changes to “Hero” since the comment')).toBeTruthy();
    await waitFor(() =>
      expect(vi.mocked(useSpaceActivity)).toHaveBeenLastCalledWith({ kinds: ['change'], entityId: 'hero', since: 42 })
    );

    fireEvent.click(getByRole('button', { name: 'Clear' }));
    await waitFor(() => expect(vi.mocked(useSpaceActivity)).toHaveBeenLastCalledWith({ kinds: ['change'] }));
  });

  it('says an undo as an undo, and where each change was made — the CLI too', () => {
    timeline({
      items: [
        { ...personEdit, seq: 3, step: 'undo', batch: 'undo-1' },
        { ...personEdit, seq: 4, origin: 'cli', client: undefined, batch: 'push-1', summary: 'Pushed the draft' }
      ]
    });
    const { getByText, getByRole } = render(<History />);

    expect(getByText('Undo')).toBeTruthy();
    expect(within(getByRole('list')).getByText('CLI')).toBeTruthy();
  });

  it('shows each row on one line in compact mode, its details behind a click', () => {
    timeline({ items: [agentEdit] });
    const { getByRole, queryByText } = render(<History />);

    expect(queryByText('Say hello on the hero')).toBeTruthy();
    fireEvent.click(getByRole('button', { name: 'One line a row' }));

    expect(queryByText('Say hello on the hero')).toBeNull();
  });

  it('says a comment as its line, and opens its thread', () => {
    timeline({
      items: [
        {
          kind: 'comment',
          at: Date.UTC(2026, 8, 23, 13),
          author: { userId: 1, name: 'Ana' },
          event: 'opened',
          threadId: 't1',
          elementId: 'hero',
          status: 'open',
          excerpt: 'Warmer',
          message: 'Ana commented on “hero”: “Warmer”'
        }
      ]
    });
    const { getByRole } = render(<History />);

    expect(getByRole('button', { name: 'Ana commented on “hero”: “Warmer”' })).toBeTruthy();
  });

  it('narrows to one kind, and offers the people the activity names', () => {
    const { getByRole, getByLabelText } = render(<History />);

    fireEvent.click(getByRole('button', { name: 'Published' }));

    expect(vi.mocked(useSpaceActivity)).toHaveBeenLastCalledWith({ kinds: ['publish'] });

    const people = within(getByLabelText('Person'))
      .getAllByRole('option')
      .map(option => option.textContent);
    expect(people).toEqual(['Anyone', 'Ana', 'Bruno']);

    fireEvent.change(getByLabelText('Person'), { target: { value: '2' } });

    expect(vi.mocked(useSpaceActivity)).toHaveBeenLastCalledWith({ kinds: ['publish'], userId: 2 });
  });

  it('asks for one element’s history when told to, and says when there is nothing — or nothing that matches', () => {
    timeline({ items: [], snapshots: [] });
    const { getByLabelText, getByText } = render(<History />);

    expect(getByText('Nothing recorded yet')).toBeTruthy();

    fireEvent.click(getByLabelText('Only the selected element'));

    expect(vi.mocked(useSpaceActivity)).toHaveBeenLastCalledWith({ entityId: 'hero' });
    expect(getByText('Nothing matches these filters')).toBeTruthy();
  });
});
