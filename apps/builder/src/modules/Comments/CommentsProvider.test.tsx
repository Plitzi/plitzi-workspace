import { CombinedGraphQLErrors } from '@apollo/client/core';
import { act, render, waitFor } from '@testing-library/react';
import { use } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import CommentsContext from './CommentsContext';
import CommentsProvider from './CommentsProvider';

import type { CommentsContextValue } from './CommentsContext';
import type { CommentThread } from '@plitzi/sdk-shared/comments';

const network = vi.hoisted(() => ({
  query: vi.fn(),
  mutate: vi.fn(),
  listeners: new Map<string, (payload: never) => void>()
}));
const toast = vi.hoisted(() => vi.fn());

vi.mock('@pmodules/Network/hooks/useBuilderNetwork', () => ({
  default: () => ({
    query: network.query,
    mutate: network.mutate,
    subscriptionManager: {
      subscribe: (event: string, listener: (payload: never) => void) => {
        network.listeners.set(event, listener);

        return () => network.listeners.delete(event);
      }
    }
  })
}));
vi.mock('@pmodules/Space/hooks/useSpaceEntitlements', () => ({ useSpaceAccess: () => ({ may: () => true }) }));
vi.mock('@plitzi/plitzi-ui/Toast', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/plitzi-ui/Toast')>()),
  useToast: () => ({ addToast: toast })
}));

const thread = (id: string, body: string, updatedAt = 1): CommentThread => ({
  id,
  elementId: 'hero',
  pageId: 'home',
  context: { breakpoint: 'desktop' },
  status: 'open',
  messages: [{ id: `${id}-1`, author: { userId: 7, name: 'Ana' }, at: 1, body }],
  createdAt: 1,
  updatedAt,
  visibility: 'team'
});

/** What the provider hands its readers, read off a reader inside it. */
const reader = { value: undefined as CommentsContextValue | undefined };

const Reader = () => {
  reader.value = use(CommentsContext);

  return null;
};

const draw = () =>
  render(
    <CommentsProvider>
      <Reader />
    </CommentsProvider>
  );

const held = (): CommentsContextValue => {
  if (!reader.value) {
    throw new Error('The provider gave nothing');
  }

  return reader.value;
};

beforeEach(() => {
  vi.clearAllMocks();
  network.listeners.clear();
  reader.value = undefined;
  network.query.mockResolvedValue({
    success: true,
    result: {
      SpaceComments: {
        viewerId: 7,
        threads: [thread('a', 'Make it bigger')],
        people: [],
        settings: { deleteAfterDays: 30 },
        plan: {
          comments: { included: true, requires: null, upgradeUrl: null },
          reviewLinks: { included: true, requires: null, upgradeUrl: null }
        }
      }
    }
  });
});

describe('CommentsProvider', () => {
  it('reads the threads and who reads them, and counts what waits by element', async () => {
    draw();

    await waitFor(() => expect(held().loading).toBe(false));
    expect(network.query).toHaveBeenCalledWith('SpaceComments', {}, 'network-only', true);
    expect(held().threads.map(each => each.id)).toEqual(['a']);
    expect(held().viewerId).toBe(7);
    expect(held().pending.get('hero')).toBe(1);
  });

  it('keeps the threads as the other editors change them', async () => {
    draw();
    await waitFor(() => expect(held().loading).toBe(false));

    act(() => network.listeners.get('SPACE_COMMENT_UPDATED')?.({ thread: thread('b', 'Another', 5) } as never));
    expect(held().threads.map(each => each.id)).toEqual(['b', 'a']);

    act(() => network.listeners.get('SPACE_COMMENT_REMOVED')?.({ threadId: 'a' } as never));
    expect(held().threads.map(each => each.id)).toEqual(['b']);
  });

  it('puts what it wrote in place and brings a new thread forward', async () => {
    network.mutate.mockResolvedValue({ success: true, result: thread('c', 'New one', 9) });
    draw();
    await waitFor(() => expect(held().loading).toBe(false));

    let sent = false;
    await act(async () => {
      sent = await held().open('hero', { breakpoint: 'mobile', theme: 'dark' }, 'New one');
    });

    expect(sent).toBe(true);
    expect(network.mutate).toHaveBeenCalledWith(
      'SpaceCommentCreate',
      { elementId: 'hero', context: { breakpoint: 'mobile', theme: 'dark' }, body: 'New one' },
      true
    );
    expect(held().threads.map(each => each.id)).toEqual(['c', 'a']);
    expect(held().focus).toMatchObject({ threadId: 'c' });
  });

  it('says a refusal in the server’s own words, and changes nothing', async () => {
    network.mutate.mockResolvedValue({
      success: false,
      error: new CombinedGraphQLErrors({ errors: [{ message: 'Only who wrote a message may change or remove it.' }] })
    });
    draw();
    await waitFor(() => expect(held().loading).toBe(false));

    let removed = true;
    await act(async () => {
      removed = await held().remove('a', 'a-1');
    });

    expect(removed).toBe(false);
    expect(toast).toHaveBeenCalledWith(
      'Only who wrote a message may change or remove it.',
      expect.objectContaining({ appeareance: 'error' })
    );
    expect(held().threads.map(each => each.id)).toEqual(['a']);
  });

  it('removes a thread whose last message went', async () => {
    network.mutate.mockResolvedValue({ success: true, result: { thread: null } });
    draw();
    await waitFor(() => expect(held().loading).toBe(false));

    await act(async () => {
      await held().remove('a', 'a-1');
    });

    expect(held().threads).toEqual([]);
    expect(held().pending.size).toBe(0);
  });

  it('knows the review links it could not read from there being none', async () => {
    draw();
    await waitFor(() => expect(held().loading).toBe(false));
    network.query.mockResolvedValue({ success: false, error: new Error('Down') });
    act(() => held().refreshLinks());
    await waitFor(() => expect(held().linksFailed).toBe(true));

    network.query.mockResolvedValue({ success: true, result: { SpaceReviewLinks: [] } });
    act(() => held().refreshLinks());
    await waitFor(() => expect(held().linksFailed).toBe(false));
  });
});
