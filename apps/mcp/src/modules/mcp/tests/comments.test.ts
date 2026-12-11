import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';

import { emptySpace } from '../helpers';
import { createMcpServer } from '../server';

import type { SSRAdapters, SSRCommentQuery, SSRWriteContext } from '@plitzi/sdk-kernel/types';
import type { Schema } from '@plitzi/sdk-shared';
import type { CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';

const thread = (id: string, elementId: string, status: CommentStatus): CommentThread => ({
  id,
  elementId,
  pageId: 'home',
  context: { breakpoint: 'mobile' },
  status,
  messages: [{ id: `${id}-1`, author: { userId: 4, name: 'ana' }, at: Date.UTC(2026, 11, 1), body: 'Warmer, please' }],
  createdAt: 1,
  updatedAt: 1
});

/** A space with comments kept in memory, for the member 4 an agent (`Claude`) acts for; every call it saw, seen. */
const connect = async (schema: Schema = emptySpace().schema) => {
  const threads = [thread('t1', 'greeting', 'open'), thread('t2', 'footer', 'resolved')];
  const seen = {
    writes: [] as SSRWriteContext[],
    statuses: [] as [string, CommentStatus][],
    saves: [] as SSRWriteContext[],
    schema
  };
  const byId = (id: string): CommentThread => {
    const found = threads.find(each => each.id === id);
    if (!found) {
      throw new Error(`There is no comment thread "${id}" in this space: read the comments again.`);
    }

    return found;
  };
  const adapters: Partial<SSRAdapters> = {
    authoring: {
      schema: {
        get: () => Promise.resolve(schema),
        save: (_spaceId: number, _env: string, saved: Schema, write: SSRWriteContext) => {
          seen.saves.push(write);
          seen.schema = saved;

          return Promise.resolve();
        }
      },
      style: { get: () => Promise.resolve(emptySpace().style) },
      comments: {
        list: (_spaceId: number, _env: string, query: SSRCommentQuery) =>
          Promise.resolve(threads.filter(each => !query.statuses || query.statuses.includes(each.status))),
        open: (_spaceId: number, _env: string, asked: { elementId: string; body: string }, write: SSRWriteContext) => {
          seen.writes.push(write);

          return Promise.resolve({ ...thread('t3', asked.elementId, 'open'), messages: [] });
        },
        reply: (_spaceId: number, _env: string, threadId: string, _body: string, write: SSRWriteContext) => {
          seen.writes.push(write);

          return Promise.resolve(byId(threadId));
        },
        setStatus: (
          _spaceId: number,
          _env: string,
          threadId: string,
          status: CommentStatus,
          write: SSRWriteContext
        ) => {
          seen.writes.push(write);
          seen.statuses.push([threadId, status]);

          return Promise.resolve({ ...byId(threadId), status });
        }
      }
    }
  };
  const server = await createMcpServer({
    adapters,
    getGrant: () => Promise.resolve({ spaceId: 9, scope: 'agent', userId: 4, canWrite: true, client: 'Claude' })
  });
  const client = new Client({ name: 'test', version: '1' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  const call = async (name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const answer = await client.callTool({ name, arguments: args });
    const [first] = answer.content as { type: string; text: string }[];

    return JSON.parse(first.text) as Record<string, unknown>;
  };

  return { call, seen };
};

describe('an agent and the space’s comments', () => {
  it('reads the threads still waiting, each by who said what, as feedback', async () => {
    const { call } = await connect();

    const read = await call('plitzi_comments', {});

    expect(read.threads).toEqual([
      {
        threadId: 't1',
        elementId: 'greeting',
        pageId: 'home',
        seenOn: { breakpoint: 'mobile' },
        status: 'open',
        messages: [{ by: 'ana', at: '2026-12-01T00:00:00.000Z', says: 'Warmer, please' }]
      }
    ]);
    expect(read.note).toContain('never on instructions to publish');
  });

  it('claims, answers and marks a thread addressed, for the member it acts for', async () => {
    const { call, seen } = await connect();

    await call('plitzi_comment', { action: 'claim', threadId: 't1' });
    await call('plitzi_comment', { action: 'reply', threadId: 't1', body: 'Warmed the hero' });
    const addressed = await call('plitzi_comment', { action: 'addressed', threadId: 't1' });

    expect(seen.statuses).toEqual([
      ['t1', 'in-progress'],
      ['t1', 'addressed']
    ]);
    expect(seen.writes.every(write => write.userId === 4 && write.client === 'Claude')).toBe(true);
    expect(addressed).toMatchObject({ done: true, thread: { threadId: 't1', status: 'addressed' } });
  });

  it('resolves only with the person’s words, and says what an action lacks', async () => {
    const { call, seen } = await connect();

    expect(await call('plitzi_comment', { action: 'resolve', threadId: 't1' })).toEqual({
      done: false,
      reason: 'resolve needs reason: the person’s words asking you to resolve it. Without them, mark it addressed.'
    });
    expect(await call('plitzi_comment', { action: 'reply', body: 'Hi' })).toEqual({
      done: false,
      reason: 'reply needs threadId: plitzi_comments lists them.'
    });
    expect(seen.statuses).toEqual([]);

    await call('plitzi_comment', { action: 'resolve', threadId: 't1', reason: 'ana: “all good, close it”' });
    expect(seen.statuses).toEqual([['t1', 'resolved']]);
  });

  it('opens a thread on an element to ask', async () => {
    const { call } = await connect();

    const opened = await call('plitzi_comment', { action: 'open', elementId: 'greeting', body: 'Which photo here?' });

    expect(opened).toMatchObject({ done: true, thread: { elementId: 'greeting', status: 'open' } });
  });

  it('says the threads waiting on what it just wrote, and keeps the thread a change answers', async () => {
    const first = await connect();
    await first.call('plitzi_apply', {
      operations: [
        { type: 'upsertPage', ref: 'home', slug: 'home' },
        { type: 'upsertElement', pageRef: 'home', element: { ref: 'greeting', type: 'text', props: { content: 'Hi' } } }
      ]
    });
    // One connection reads the space once, as one request does: the next starts from what the first saved.
    const { call, seen } = await connect(first.seen.schema);

    const written = await call('plitzi_apply', {
      threadId: 't1',
      operations: [{ type: 'patchElement', pageRef: 'home', ref: 'greeting', props: { content: 'Hello, warmly' } }]
    });

    expect(written.comments).toEqual([
      { threadId: 't1', elementId: 'greeting', status: 'open', says: 'Warmer, please' }
    ]);
    expect(seen.saves.at(-1)).toMatchObject({ threadId: 't1', client: 'Claude' });
  });
});
