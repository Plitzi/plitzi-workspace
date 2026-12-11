import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import ActivityFocusContext from '@pmodules/History/ActivityFocusContext';

import Comments from './Comments';
import CommentsContext from './CommentsContext';

import type { CommentsContextValue } from './CommentsContext';
import type { CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';
import type { AppContextValue } from '@pmodules/App/AppContext';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@plitzi/sdk-shared/theme/react', () => ({
  SPACE_THEME_AREA: 'space',
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() })
}));
vi.mock('@pmodules/Builder/hooks/useRevealElement', () => ({ default: () => vi.fn() }));
vi.mock('@pmodules/Builder/helpers/elementChain', () => ({ chainOf: () => ({ rootId: 'home', ancestors: [] }) }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({ query: () => Promise.resolve({ result: { SpaceReviewLinks: [] } }), mutate: vi.fn() })
}));

const flat = {
  hero: {
    id: 'hero',
    attributes: {},
    definition: { label: 'Hero', type: 'container', rootId: 'home', styleSelectors: { base: '' } }
  }
};

const thread = (id: string, elementId: string, status: CommentStatus, author = 7): CommentThread => ({
  id,
  elementId,
  pageId: 'home',
  context: { breakpoint: 'mobile', theme: 'dark' },
  status,
  messages: [
    { id: `${id}-1`, author: { userId: author, name: author === 7 ? 'Ana' : 'Bruno' }, at: 1, body: `Note ${id}` }
  ],
  createdAt: 1,
  updatedAt: 1,
  visibility: 'team'
});

const actions = {
  open: vi.fn(() => Promise.resolve(true)),
  reply: vi.fn(() => Promise.resolve(true)),
  setStatus: vi.fn(() => Promise.resolve(true)),
  edit: vi.fn(() => Promise.resolve(true)),
  remove: vi.fn(() => Promise.resolve(true)),
  assign: vi.fn(() => Promise.resolve(true)),
  setVisibility: vi.fn(() => Promise.resolve(true)),
  approve: vi.fn(() => Promise.resolve(true)),
  replaceThread: vi.fn(),
  deleteThread: vi.fn(() => Promise.resolve(true)),
  setDeleteAfter: vi.fn(() => Promise.resolve(true)),
  openPopover: vi.fn(),
  closePopover: vi.fn()
};

const draw = (
  selected: string | undefined,
  threads: CommentThread[],
  focusOn = vi.fn(),
  writable = true,
  canModerate = false
) => {
  // Each key the panel reads, answered by name: the selection, and the trees an element is looked for in.
  const store: Record<string, unknown> = { elementSelected: selected, 'schema.flat': flat, 'schema.components': {} };
  vi.mocked(useBuilderStore).mockImplementation(((keys: string | string[]) =>
    Array.isArray(keys) ? [keys.map(key => store[key])] : [store[keys]]) as unknown as typeof useBuilderStore);
  const value: CommentsContextValue = {
    threads,
    viewerId: 7,
    people: [
      { userId: 7, name: 'Ana' },
      { userId: 8, name: 'Bruno' }
    ],
    waitingForYou: threads.filter(each => each.assignee?.userId === 7).length,
    loading: false,
    failed: false,
    pending: new Map(),
    pins: new Map(),
    pinsMode: 'all',
    setPinsMode: vi.fn(),
    pinsQuiet: 'twoWeeks',
    setPinsQuiet: vi.fn(),
    writable,
    settings: { deleteAfterDays: 30 },
    canModerate,
    ...(writable
      ? {}
      : {
          plan: {
            comments: { included: false, requires: 'Site', upgradeUrl: 'https://plitzi.test/pricing' },
            reviewLinks: { included: false, requires: 'App+', upgradeUrl: 'https://plitzi.test/pricing' }
          }
        }),
    focusOn: vi.fn(),
    ...actions
  };

  return render(
    <AppContext value={{ displayMode: 'mobile', setDisplayMode: vi.fn() } as unknown as AppContextValue}>
      <ActivityFocusContext value={{ focusOn }}>
        <CommentsContext value={value}>
          <Comments />
        </CommentsContext>
      </ActivityFocusContext>
    </AppContext>
  );
};

beforeEach(() => vi.clearAllMocks());

describe('Comments', () => {
  it('asks for an element before a comment, and says so when there is nothing yet', () => {
    draw(undefined, []);

    expect(screen.getByText('Select an element on the canvas or in Layers to comment on it.')).toBeTruthy();
    expect(screen.getByText('No comments yet')).toBeTruthy();
  });

  it('comments on the element selected, as the canvas shows it now', async () => {
    draw('hero', []);

    fireEvent.change(screen.getByLabelText(/Comment on/), { target: { value: 'Make it warmer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }));

    await waitFor(() =>
      expect(actions.open).toHaveBeenCalledWith('hero', { breakpoint: 'mobile', theme: 'dark' }, 'Make it warmer')
    );
  });

  it('lists the threads still waiting, and the resolved ones when asked', () => {
    draw(undefined, [thread('a', 'hero', 'open'), thread('b', 'hero', 'resolved')]);

    expect(screen.getByText('Note a')).toBeTruthy();
    expect(screen.queryByText('Note b')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Resolved' }));

    expect(screen.getByText('Note b')).toBeTruthy();
    expect(screen.queryByText('Note a')).toBeNull();
  });

  it('keeps a thread whose element was removed, saying so', () => {
    draw(undefined, [thread('a', 'gone', 'open')]);

    expect(screen.getByText('“gone” · removed')).toBeTruthy();
  });

  it('offers to change or remove only the reader’s own messages', () => {
    draw(undefined, [thread('a', 'hero', 'open', 7), thread('b', 'hero', 'open', 8)]);

    const row = (body: string): HTMLElement => {
      const found = screen.getByText(body).closest('li');
      if (!found) {
        throw new Error(`No message reads ${body}`);
      }

      return found;
    };

    expect(within(row('Note a')).getByRole('button', { name: 'Edit' })).toBeTruthy();
    expect(within(row('Note b')).queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('offers the people of the space after @, and writes the one picked', () => {
    draw('hero', []);
    const field = screen.getByLabelText(/Comment on/);

    fireEvent.change(field, { target: { value: 'Ask @br', selectionStart: 7 } });
    fireEvent.keyUp(field);
    const option = screen.getByRole('option', { name: '@Bruno' });
    fireEvent.mouseDown(option);

    expect((field as HTMLTextAreaElement).value).toBe('Ask @Bruno ');
  });

  it('lists the threads waiting on the reader under For you, and assigns one', async () => {
    draw(undefined, [
      { ...thread('a', 'hero', 'open'), assignee: { userId: 7, name: 'Ana' } },
      thread('b', 'hero', 'open')
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'For you · 1' }));

    expect(screen.getByText('Note a')).toBeTruthy();
    expect(screen.queryByText('Note b')).toBeNull();

    fireEvent.change(screen.getByLabelText('Assigned to'), { target: { value: '8' } });
    await waitFor(() => expect(actions.assign).toHaveBeenCalledWith('a', 8));
  });

  it('shares a thread with the client, and approves what a guest wrote for agents when it may moderate', async () => {
    const guestThread: CommentThread = {
      ...thread('g', 'hero', 'open'),
      visibility: 'shared',
      approval: 'pending',
      messages: [{ id: 'g-1', author: { userId: null, name: 'Carla' }, at: 1, body: 'Too small', guest: true }]
    };
    draw(undefined, [guestThread]);
    expect(screen.queryByRole('button', { name: 'Approve for agents' })).toBeNull();
    expect(screen.getByText(/until someone who moderates the comments approves it/)).toBeTruthy();

    cleanup();
    draw(undefined, [thread('a', 'hero', 'open'), guestThread], vi.fn(), true, true);

    expect(screen.getByText('Carla (guest)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Team only' }));
    fireEvent.click(screen.getByRole('button', { name: 'Approve for agents' }));

    await waitFor(() => expect(actions.setVisibility).toHaveBeenCalledWith('a', 'shared'));
    expect(actions.approve).toHaveBeenCalledWith('g');
  });

  it('says a thread’s element changed since, and opens what changed', () => {
    const focusOn = vi.fn();
    draw(undefined, [{ ...thread('a', 'hero', 'open'), changesSince: 2, createdAt: 5 }], focusOn);

    fireEvent.click(screen.getByRole('button', { name: /Changed since · 2/ }));

    expect(focusOn).toHaveBeenCalledWith({ entityId: 'hero', since: 5, label: 'Changes to “Hero” since the comment' });
  });

  it('offers to undo the changes made for a thread, and nothing when none were', () => {
    draw(undefined, [{ ...thread('a', 'hero', 'addressed'), changesMade: 2 }, thread('b', 'hero', 'open')]);

    expect(screen.getAllByRole('button', { name: /Undo its/ }).map(button => button.textContent)).toEqual([
      'Undo its 2 changes'
    ]);
  });

  it('keeps the threads to read on a plan without comments, saying which plan has them', () => {
    draw('hero', [thread('a', 'hero', 'open')], vi.fn(), false);

    expect(screen.getByText('Note a')).toBeTruthy();
    expect(screen.getByText(/Comments are included from the Site plan, or a Team workspace/)).toBeTruthy();
    expect(screen.queryByLabelText('Reply')).toBeNull();
  });

  it('offers to delete a whole thread only to who may moderate the comments, its opener included', () => {
    draw(undefined, [thread('a', 'hero', 'open', 7)]);
    expect(screen.queryByRole('button', { name: 'Delete thread' })).toBeNull();

    cleanup();
    draw(undefined, [thread('a', 'hero', 'open', 7), thread('b', 'hero', 'open', 8)], vi.fn(), true, true);
    expect(screen.getAllByRole('button', { name: 'Delete thread' })).toHaveLength(2);
  });

  it('answers and resolves a thread in place', async () => {
    draw(undefined, [thread('a', 'hero', 'open')]);

    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'Done, 40px now' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));

    await waitFor(() => expect(actions.reply).toHaveBeenCalledWith('a', 'Done, 40px now'));
    expect(actions.setStatus).toHaveBeenCalledWith('a', 'resolved');
  });
});
