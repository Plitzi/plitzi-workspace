import { describe, expect, it } from 'vitest';

import { threadsOn } from './helpers';

import type { CommentThread } from '@plitzi/sdk-shared/comments';

const thread = (id: string, at: Partial<CommentThread>): CommentThread => ({
  id,
  elementId: 'title',
  pageId: 'home',
  sketchId: 's1',
  context: { breakpoint: 'desktop' },
  status: 'open',
  messages: [{ id: `${id}-1`, author: { userId: 1, name: 'Ana' }, at: 1, body: 'Hi' }],
  createdAt: 1,
  updatedAt: 1,
  visibility: 'team',
  ...at
});

const page = { id: 'home', sketchId: 's1', nodes: { title: {}, card: {} } };

describe('threadsOn', () => {
  it('groups a page’s threads by what they are on, and leaves out other pages’, sketches’ and what is gone', () => {
    const threads = [
      thread('a', {}),
      thread('b', { elementId: 'card' }),
      thread('c', {}),
      thread('d', { pageId: 'menu' }),
      thread('e', { sketchId: 's2' }),
      thread('f', { elementId: 'gone' }),
      thread('g', { sketchId: undefined })
    ];

    expect(threadsOn(threads, page).map(group => [group.nodeId, group.threads.map(each => each.id)])).toEqual([
      ['title', ['a', 'c']],
      ['card', ['b']]
    ]);
    expect(threadsOn(threads, page, 'card').map(group => group.nodeId)).toEqual(['card']);
  });
});
