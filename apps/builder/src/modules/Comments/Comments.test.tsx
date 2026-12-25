import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBuilderStore } from '@plitzi/sdk-shared/store';
import AppContext from '@pmodules/App/AppContext';
import ActivityFocusContext from '@pmodules/History/ActivityFocusContext';

import Comments from './Comments';
import CommentsContext from './CommentsContext';

import type { CommentsContextValue, CommentsShare } from './CommentsContext';
import type { CommentStatus, CommentThread, ReviewLink } from '@plitzi/sdk-shared/comments';
import type { AppContextValue } from '@pmodules/App/AppContext';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: vi.fn() }));
vi.mock('@plitzi/sdk-shared/theme/react', () => ({
  SPACE_THEME_AREA: 'space',
  useTheme: () => ({ resolvedTheme: 'dark', setTheme: vi.fn() })
}));
vi.mock('@pmodules/Builder/hooks/useRevealElement', () => ({ default: () => vi.fn() }));
vi.mock('@pmodules/Branches/hooks/useOpenBranches', () => ({
  default: () => ({ branches: [{ name: 'autumn' }, { name: 'spring' }], tones: {}, failed: false })
}));
vi.mock('@pmodules/Builder/helpers/elementChain', () => ({ chainOf: () => ({ rootId: 'home', ancestors: [] }) }));
vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({
    query: () => Promise.resolve({ result: { SpaceReviewLinks: [] } }),
    mutate: vi.fn(),
    place: { environment: 'main' }
  })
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
  followSketchPage: vi.fn(() => Promise.resolve(0)),
  edit: vi.fn(() => Promise.resolve(true)),
  remove: vi.fn(() => Promise.resolve(true)),
  assign: vi.fn(() => Promise.resolve(true)),
  setVisibility: vi.fn(() => Promise.resolve(true)),
  approve: vi.fn(() => Promise.resolve(true)),
  replaceThread: vi.fn(),
  deleteThread: vi.fn(() => Promise.resolve(true)),
  setDeleteAfter: vi.fn(() => Promise.resolve(true)),
  openPopover: vi.fn(),
  closePopover: vi.fn(),
  refreshLinks: vi.fn(),
  makeLink: vi.fn(() => Promise.resolve(undefined)),
  revokeLink: vi.fn(() => Promise.resolve(true)),
  setMessageInternal: vi.fn(() => Promise.resolve(true))
};

const ACME: ReviewLink = {
  id: 'l1',
  label: 'Acme',
  createdBy: { userId: 7, name: 'Ana' },
  createdAt: 1,
  url: 'https://shop.test/?plitzi-review=t',
  threads: 2,
  messages: 5
};

const draw = (
  selected: string | undefined,
  threads: CommentThread[],
  focusOn = vi.fn(),
  writable = true,
  canModerate = false,
  share?: CommentsShare
) => {
  // Each key the panel reads, answered by name: the selection, and the trees an element is looked for in.
  const store: Record<string, unknown> = { elementSelected: selected, 'schema.flat': flat, 'schema.components': {} };
  vi.mocked(useBuilderStore).mockImplementation(((keys: string | string[]) =>
    Array.isArray(keys) ? [keys.map(key => store[key])] : [store[keys]]) as unknown as typeof useBuilderStore);
  const value: CommentsContextValue = {
    threads,
    viewerId: 7,
    viewer: { userId: 7, unreadMentions: new Set() },
    links: [ACME],
    linksFailed: false,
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
    shareLink: vi.fn(),
    ...(share ? { share } : {}),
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

/** A thread's row in the list, by what its latest message says. */
const rowOf = (said: RegExp) => screen.getByRole('button', { name: said });

/** A thread opened whole, from its row — and the way back to the list. */
const openThread = (said: RegExp) => fireEvent.click(rowOf(said));
const back = () => fireEvent.click(screen.getByRole('button', { name: /All threads/ }));

/** The new comment, opened from the panel's top. */
const compose = () => fireEvent.click(screen.getByRole('button', { name: 'New comment' }));

describe('Comments', () => {
  it('asks for an element before a comment, and says so when there is nothing yet', () => {
    draw(undefined, []);

    expect(screen.getByText('No comments yet')).toBeTruthy();
    compose();
    expect(screen.getByText('Choose what to comment on')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByText('Choose what to comment on')).toBeNull();
  });

  it('comments on the element selected, as the canvas shows it now, from the top of the list', async () => {
    draw('hero', []);
    compose();

    expect(document.activeElement).toBe(screen.getByLabelText(/Comment on/));
    fireEvent.change(screen.getByLabelText(/Comment on/), { target: { value: 'Make it warmer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Comment' }));

    await waitFor(() =>
      expect(actions.open).toHaveBeenCalledWith('hero', { breakpoint: 'mobile', theme: 'dark' }, 'Make it warmer')
    );
  });

  it('lists the threads still waiting under their page, and the resolved ones when asked', () => {
    draw(undefined, [thread('a', 'hero', 'open'), thread('b', 'hero', 'resolved')]);

    expect(screen.getByRole('region', { name: 'home' })).toBeTruthy();
    expect(rowOf(/Note a/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Note b/ })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Resolved/ }));

    expect(rowOf(/Note b/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Note a/ })).toBeNull();
  });

  it('keeps a thread whose element was removed, saying so', () => {
    draw(undefined, [thread('a', 'gone', 'open')]);

    expect(screen.getByText('gone · removed')).toBeTruthy();
  });

  it('opens a thread whole, and goes back to the list', () => {
    draw('hero', [thread('a', 'hero', 'open')]);

    openThread(/Note a/);
    expect(screen.getByLabelText('Reply')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'New comment' })).toBeNull();

    back();
    expect(rowOf(/Note a/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'New comment' })).toBeTruthy();
  });

  it('narrows the threads to the element selected, when asked', () => {
    draw('hero', [thread('a', 'hero', 'open'), thread('b', 'other', 'open')]);

    expect(rowOf(/Note b/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Only on “Hero”/ }));
    expect(rowOf(/Note a/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Note b/ })).toBeNull();
  });

  it('keeps how the comments show and are kept, and the review links, in tabs of their own', () => {
    draw(undefined, [thread('a', 'hero', 'open')]);
    expect(screen.queryByLabelText('Pins on the canvas')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByLabelText('Pins on the canvas')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Note a/ })).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Review links' }));
    expect(screen.getByLabelText('Who the link is for')).toBeTruthy();
  });

  it('offers to change or remove only the reader’s own messages', () => {
    draw(undefined, [thread('a', 'hero', 'open', 7), thread('b', 'hero', 'open', 8)]);

    openThread(/Note a/);
    expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy();
    back();
    openThread(/Note b/);
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('offers the people of the space after @, and writes the one picked', () => {
    draw('hero', []);
    compose();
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

    fireEvent.click(screen.getByRole('button', { name: /^For you/ }));

    expect(rowOf(/Note a/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Note b/ })).toBeNull();

    openThread(/Note a/);
    fireEvent.change(screen.getByLabelText('Assigned to'), { target: { value: '8' } });
    await waitFor(() => expect(actions.assign).toHaveBeenCalledWith('a', 8));
  });

  it('shares a thread with the client of one link, and approves what a guest wrote for agents when it may moderate', async () => {
    const guestThread: CommentThread = {
      ...thread('g', 'hero', 'open'),
      visibility: 'shared',
      linkId: 'l1',
      approval: 'pending',
      messages: [{ id: 'g-1', author: { userId: null, name: 'Carla' }, at: 1, body: 'Too small', guest: true }]
    };
    draw(undefined, [guestThread]);
    openThread(/Too small/);
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    expect(screen.getByText(/until someone who moderates comments approves it/)).toBeTruthy();

    cleanup();
    draw(undefined, [thread('a', 'hero', 'open'), guestThread], vi.fn(), true, true);

    openThread(/Note a/);
    fireEvent.change(screen.getByLabelText('Share with a client'), { target: { value: 'l1' } });
    // Asked first: what the team wrote before stays internal unless shown.
    expect(actions.setVisibility).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Share with Acme' }));
    await waitFor(() => expect(actions.setVisibility).toHaveBeenCalledWith('a', 'shared', 'l1', ['a-1']));
    back();
    openThread(/Too small/);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /Shared with Acme/ }).disabled).toBe(true);
    expect(screen.getByText('Carla (guest)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(actions.approve).toHaveBeenCalledWith('g');
  });

  it('says a thread’s element changed since, and opens what changed', () => {
    const focusOn = vi.fn();
    draw(undefined, [{ ...thread('a', 'hero', 'open'), changesSince: 2, createdAt: 5 }], focusOn);

    openThread(/Note a/);
    fireEvent.click(screen.getByRole('button', { name: /Changed since · 2/ }));

    expect(focusOn).toHaveBeenCalledWith({ entityId: 'hero', since: 5, label: 'Changes to “Hero” since the comment' });
  });

  it('offers to undo the changes made for a thread, and nothing when none were', () => {
    draw(undefined, [{ ...thread('a', 'hero', 'addressed'), changesMade: 2 }, thread('b', 'hero', 'open')]);

    openThread(/Note a/);
    expect(screen.getAllByRole('button', { name: /Undo its/ }).map(button => button.textContent)).toEqual([
      'Undo its 2 changes'
    ]);
    back();
    openThread(/Note b/);
    expect(screen.queryByRole('button', { name: /Undo its/ })).toBeNull();
  });

  it('keeps the threads to read on a plan without comments, saying which plan has them', () => {
    draw('hero', [thread('a', 'hero', 'open')], vi.fn(), false);

    expect(rowOf(/Note a/)).toBeTruthy();
    expect(screen.getByText(/Comments are included from the Site plan, or a Team workspace/)).toBeTruthy();
    openThread(/Note a/);
    expect(screen.queryByLabelText('Reply')).toBeNull();
  });

  it('offers to delete a whole thread only to who may moderate the comments, its opener included', () => {
    draw(undefined, [thread('a', 'hero', 'open', 7)]);
    openThread(/Note a/);
    expect(screen.queryByRole('button', { name: 'Delete thread' })).toBeNull();

    cleanup();
    draw(undefined, [thread('a', 'hero', 'open', 7), thread('b', 'hero', 'open', 8)], vi.fn(), true, true);
    openThread(/Note b/);
    expect(screen.getByRole('button', { name: 'Delete thread' })).toBeTruthy();
  });

  it('answers and resolves a thread, opened', async () => {
    draw(undefined, [thread('a', 'hero', 'open')]);

    openThread(/Note a/);
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'Done, 40px now' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reply' }));
    fireEvent.click(screen.getByRole('button', { name: 'Resolve' }));

    await waitFor(() => expect(actions.reply).toHaveBeenCalledWith('a', 'Done, 40px now', false));
    expect(actions.setStatus).toHaveBeenCalledWith('a', 'resolved');
  });

  it('lists each review link with what is on it, and asks what becomes of its threads before revoking it', async () => {
    draw(undefined, []);
    fireEvent.click(screen.getByRole('tab', { name: 'Review links' }));

    expect(screen.getByRole('button', { name: /2 threads · 5 comments/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Copy the link for / })).toBeTruthy();
    // Revoking is in the link's menu: copying is what a row is for, removing it rare and asked first.
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Acme’s link' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Revoke/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Revoke and delete its 2 threads' }));
    await waitFor(() => expect(actions.revokeLink).toHaveBeenCalledWith('l1', true));
  });

  it('narrows the threads to where they come from — the team, or a review link, opened from Review links too', () => {
    const onLink: CommentThread = { ...thread('g', 'hero', 'open'), visibility: 'shared', linkId: 'l1' };
    draw(undefined, [onLink, thread('a', 'hero', 'open')]);
    fireEvent.click(screen.getByRole('tab', { name: 'Review links' }));
    fireEvent.click(screen.getByRole('button', { name: /2 threads · 5 comments/ }));

    expect(rowOf(/Note g/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Note a/ })).toBeNull();
    expect(screen.getByLabelText<HTMLSelectElement>('From').value).toBe('l1');

    fireEvent.change(screen.getByLabelText('From'), { target: { value: 'team' } });
    expect(rowOf(/Note a/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Note g/ })).toBeNull();

    fireEvent.change(screen.getByLabelText('From'), { target: { value: 'all' } });
    expect(rowOf(/Note a/)).toBeTruthy();
    expect(rowOf(/Note g/)).toBeTruthy();
  });

  it('asks to confirm an addressed thread is done, and only to reopen a resolved one', async () => {
    draw(undefined, [thread('a', 'hero', 'addressed'), thread('r', 'hero', 'resolved')]);

    openThread(/Note a/);
    expect(screen.queryByRole('button', { name: 'Resolve' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm it’s done' }));
    await waitFor(() => expect(actions.setStatus).toHaveBeenCalledWith('a', 'resolved'));

    back();
    fireEvent.click(screen.getByRole('button', { name: /^All/ }));
    openThread(/Note r/);
    expect(screen.queryByRole('button', { name: /Resolve|Confirm/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    await waitFor(() => expect(actions.setStatus).toHaveBeenCalledWith('r', 'open'));
  });

  it('lets a person do to a thread what an agent may: take it on, mark it done, send it back', async () => {
    const addressed: CommentThread = {
      ...thread('d', 'hero', 'addressed'),
      statusBy: { userId: 7, name: 'Ana' },
      statusClient: 'Claude Code'
    };
    draw(undefined, [thread('a', 'hero', 'open'), addressed]);

    openThread(/Note a/);
    fireEvent.click(screen.getByRole('button', { name: 'I’m on it' }));
    await waitFor(() => expect(actions.setStatus).toHaveBeenCalledWith('a', 'in-progress'));
    fireEvent.click(screen.getByRole('button', { name: 'Mark it done' }));
    await waitFor(() => expect(actions.setStatus).toHaveBeenCalledWith('a', 'addressed'));

    back();
    openThread(/Note d/);
    expect(screen.getByText(/says it’s done/).textContent).toContain('Claude Code');
    fireEvent.click(screen.getByRole('button', { name: 'Not yet' }));
    await waitFor(() => expect(actions.setStatus).toHaveBeenCalledWith('d', 'open'));
  });

  it('draws a person named in a message apart, and opens who they are', () => {
    const naming: CommentThread = {
      ...thread('m', 'hero', 'open'),
      assignee: { userId: 8, name: 'Bruno' },
      messages: [
        {
          id: 'm-1',
          author: { userId: 7, name: 'Ana' },
          at: 1,
          body: 'Look @Bruno',
          mentions: [{ userId: 8, name: 'Bruno' }]
        }
      ]
    };
    draw(undefined, [naming]);

    openThread(/Look/);
    fireEvent.click(screen.getByRole('button', { name: '@Bruno' }));
    const card = screen.getByRole('dialog', { name: '@Bruno' });
    expect(card.textContent).toContain('1 open thread given to them');
    expect(card.textContent).toContain('1 open thread names them');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: '@Bruno' })).toBeNull();
  });

  it('shares a thread showing the team’s earlier words when asked, or chosen one by one', async () => {
    const two: CommentThread = {
      ...thread('t', 'hero', 'open'),
      messages: [
        { id: 't-1', author: { userId: 7, name: 'Ana' }, at: 1, body: 'Internal first' },
        { id: 't-2', author: { userId: 8, name: 'Bruno' }, at: 2, body: 'For the client' }
      ]
    };
    draw(undefined, [two], vi.fn(), true, true);
    openThread(/For the client/);

    fireEvent.change(screen.getByLabelText('Share with a client'), { target: { value: 'l1' } });
    fireEvent.click(screen.getByLabelText(/Choose which/));
    fireEvent.click(screen.getByRole('checkbox', { name: /For the client/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Share with Acme' }));
    await waitFor(() => expect(actions.setVisibility).toHaveBeenCalledWith('t', 'shared', 'l1', ['t-1']));
  });

  it('writes an internal note on a shared thread, and turns a message internal or the client’s', async () => {
    const shared: CommentThread = {
      ...thread('s', 'hero', 'open'),
      visibility: 'shared',
      linkId: 'l1',
      messages: [
        { id: 's-1', author: { userId: 7, name: 'Ana' }, at: 1, body: 'Ours', internal: true },
        { id: 's-2', author: { userId: 7, name: 'Ana' }, at: 2, body: 'Theirs' }
      ]
    };
    draw(undefined, [shared]);
    openThread(/Theirs/);

    expect(screen.getByText('Internal')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Show it to Acme' }));
    await waitFor(() => expect(actions.setMessageInternal).toHaveBeenCalledWith('s', 's-1', false));
    fireEvent.click(screen.getByRole('button', { name: 'Make it internal' }));
    await waitFor(() => expect(actions.setMessageInternal).toHaveBeenCalledWith('s', 's-2', true));

    fireEvent.click(screen.getByRole('radio', { name: 'Internal note' }));
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'Check the font' } });
    fireEvent.click(screen.getByRole('button', { name: 'Note' }));
    await waitFor(() => expect(actions.reply).toHaveBeenCalledWith('s', 'Check the font', true));
  });

  // A branch's card made its own client link, a second form of the same thing: it opens Review links instead, on a
  // link to the branch — and there a link is to the draft or to any open branch, chosen.
  it('opens Review links on a link to the branch a card asked for, the draft or another branch chosen there', async () => {
    draw(undefined, [], vi.fn(), true, false, { branch: 'autumn', count: 1 });

    const target = screen.getByLabelText('Link to');
    expect((target as HTMLSelectElement).value).toBe('autumn');
    fireEvent.change(screen.getByRole('textbox', { name: 'Who the link is for' }), { target: { value: 'Acme' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }));
    await waitFor(() => expect(actions.makeLink).toHaveBeenCalledWith('Acme', 'autumn'));

    fireEvent.change(target, { target: { value: '' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Who the link is for' }), { target: { value: 'Bo' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create link' }));
    await waitFor(() => expect(actions.makeLink).toHaveBeenCalledWith('Bo', undefined));
  });
});
