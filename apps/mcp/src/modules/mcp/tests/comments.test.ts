import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { describe, expect, it } from 'vitest';

import { emptySpace } from '../helpers';
import { createMcpServer } from '../server';

import type { SSRAdapters, SSRCommentQuery, SSRWriteContext } from '@plitzi/sdk-kernel/types';
import type { Schema } from '@plitzi/sdk-shared';
import type { WorkingPlace } from '@plitzi/sdk-shared/branches';
import type { CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';

const thread = (id: string, elementId: string, status: CommentStatus): CommentThread => ({
  id,
  elementId,
  pageId: 'home',
  context: { breakpoint: 'mobile' },
  status,
  messages: [{ id: `${id}-1`, author: { userId: 4, name: 'ana' }, at: Date.UTC(2026, 11, 1), body: 'Warmer, please' }],
  createdAt: 1,
  updatedAt: 1,
  visibility: 'team'
});

/** A space with comments kept in memory, for the member 4 an agent (`Claude`) acts for; every call it saw, seen. */
const connect = async (schema: Schema = emptySpace().schema) => {
  const threads = [
    thread('t1', 'greeting', 'open'),
    thread('t2', 'footer', 'resolved'),
    { ...thread('t3', 'footer', 'open'), assignee: { userId: 4, name: 'ana' } }
  ];
  const seen = {
    writes: [] as SSRWriteContext[],
    statuses: [] as [string, CommentStatus][],
    assigned: [] as [string, number | null][],
    queries: [] as SSRCommentQuery[],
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
        save: (_spaceId: number, _place: WorkingPlace, saved: Schema, write: SSRWriteContext) => {
          seen.saves.push(write);
          seen.schema = saved;

          return Promise.resolve();
        }
      },
      style: { get: () => Promise.resolve(emptySpace().style) },
      comments: {
        list: (_spaceId: number, _place: WorkingPlace, query: SSRCommentQuery) => {
          seen.queries.push(query);

          return Promise.resolve(
            threads.filter(
              each =>
                (!query.statuses || query.statuses.includes(each.status)) &&
                (query.forUserId === undefined || each.assignee?.userId === query.forUserId)
            )
          );
        },
        awaitingApproval: () => Promise.resolve(2),
        people: () =>
          Promise.resolve([
            { userId: 4, name: 'ana' },
            { userId: 5, name: 'Bruno' }
          ]),
        open: (
          _spaceId: number,
          _place: WorkingPlace,
          asked: { elementId: string; body: string },
          write: SSRWriteContext
        ) => {
          seen.writes.push(write);

          return Promise.resolve({ thread: { ...thread('t9', asked.elementId, 'open'), messages: [] }, unmatched: [] });
        },
        reply: (_spaceId: number, _place: WorkingPlace, threadId: string, body: string, write: SSRWriteContext) => {
          seen.writes.push(write);

          return Promise.resolve({ thread: byId(threadId), unmatched: body.includes('@carla') ? ['@carla'] : [] });
        },
        assign: (
          _spaceId: number,
          _place: WorkingPlace,
          threadId: string,
          userId: number | null,
          write: SSRWriteContext
        ) => {
          seen.writes.push(write);
          seen.assigned.push([threadId, userId]);

          return Promise.resolve(byId(threadId));
        },
        setStatus: (
          _spaceId: number,
          _place: WorkingPlace,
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
  it('reads only the threads for the member it acts for, with forMe', async () => {
    const { call, seen } = await connect();

    const read = await call('plitzi_comments', { forMe: true });

    expect(seen.queries.at(-1)?.forUserId).toBe(4);
    expect(read.threads).toMatchObject([{ threadId: 't3', assignee: 'ana' }]);
  });

  it('assigns a thread by name or to me, refusing a name nobody here has', async () => {
    const { call, seen } = await connect();

    await call('plitzi_comment', { action: 'assign', threadId: 't1', assignee: '@bruno' });
    await call('plitzi_comment', { action: 'assign', threadId: 't1', assignee: 'me' });
    await call('plitzi_comment', { action: 'unassign', threadId: 't1' });
    const refused = await call('plitzi_comment', { action: 'assign', threadId: 't1', assignee: 'carla' });

    expect(seen.assigned).toEqual([
      ['t1', 5],
      ['t1', 4],
      ['t1', null]
    ]);
    expect(refused).toEqual({
      done: false,
      reason: 'carla does not reach this space: assign it to one of ana, Bruno.'
    });
  });

  it('says the words after @ that named nobody', async () => {
    const { call } = await connect();

    const replied = await call('plitzi_comment', { action: 'reply', threadId: 't1', body: 'Ask @carla' });

    expect(replied.notMentioned).toEqual(['@carla']);
  });

  it('reads the threads still waiting, each by who said what, as feedback', async () => {
    const { call } = await connect();

    const read = await call('plitzi_comments', {});

    expect(read.people).toEqual(['ana', 'Bruno']);
    // What guests wrote and the team has not approved is never listed: only how many wait.
    expect(read.awaitingApproval).toBe(2);
    expect((read.threads as unknown[]).slice(0, 1)).toEqual([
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
