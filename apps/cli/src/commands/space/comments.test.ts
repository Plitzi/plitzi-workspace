import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeConnection } from '../../account/connection';
import { fakePlatform } from '../../tests/fakePlatform';

import type { FakePlatform } from '../../tests/fakePlatform';
import type { CommentStatus, CommentThread } from '@plitzi/sdk-shared/comments';

/** `plitzi space comments` and `plitzi space comment`: the space's feedback, read and answered as the person. */

let platform: FakePlatform;
let home: string;
const said = { out: '', err: '' };

vi.mock('../../account/oauth', async importOriginal => ({
  ...(await importOriginal<typeof import('../../account/oauth')>()),
  openBrowser: () => undefined
}));

const { comment, comments } = await import('./comments');

const thread = (id: string, status: CommentStatus): CommentThread => ({
  id,
  elementId: 'hero',
  pageId: 'home',
  context: { breakpoint: 'desktop' },
  status,
  messages: [
    { id: `${id}-1`, author: { userId: 2, name: 'ana' }, at: 1, body: `Warmer ${id}` },
    { id: `${id}-2`, author: { userId: 2, name: 'ana' }, client: 'Claude', at: 2, body: 'On it' }
  ],
  createdAt: 1,
  updatedAt: 2,
  visibility: 'team'
});

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-comments-'));
  process.env.XDG_CONFIG_HOME = path.join(home, 'config');
  platform = await fakePlatform();
  platform.valid.add('live');
  await writeConnection({
    api: platform.api,
    grant: { clientId: 'c', accessToken: 'live' },
    space: { id: 3, name: 'Shop', permanentUrl: 'shop' }
  });
  said.out = '';
  said.err = '';
  vi.spyOn(console, 'log').mockImplementation((line: string) => {
    said.out += `${line}\n`;
  });
  vi.spyOn(console, 'error').mockImplementation((line: string) => {
    said.err += `${line}\n`;
  });
  process.exitCode = undefined;
});

afterEach(async () => {
  vi.restoreAllMocks();
  await platform.close();
  await fs.rm(home, { recursive: true, force: true });
  process.exitCode = undefined;
});

describe('plitzi space comments', () => {
  it('lists the threads waiting, an agent named for whom it wrote, and how to answer', async () => {
    platform.comments.threads.push(thread('t1', 'open'), thread('t2', 'resolved'));

    await comments({});

    expect(said.out).toContain('#t1');
    expect(said.out).not.toContain('#t2');
    expect(said.out).toContain('Claude for ana:');
    expect(said.out).toContain('plitzi space comment <thread> --reply');
    expect(new URLSearchParams(platform.comments.asked[0]).get('statuses')).toBe('open,in-progress,addressed');
  });

  it('answers every thread of an element as one object with --all --json', async () => {
    platform.comments.threads.push(thread('t1', 'open'), thread('t2', 'resolved'));

    await comments({ all: true, element: 'hero', json: true });

    expect((JSON.parse(said.out) as { threads: CommentThread[] }).threads.map(each => each.id)).toEqual(['t1', 't2']);
    expect(platform.comments.asked[0]).toBe('?elementId=hero');
  });

  it('lists only the threads for you with --mine, each saying who it is assigned to', async () => {
    platform.comments.threads.push(thread('t1', 'open'), {
      ...thread('t2', 'open'),
      assignee: { userId: 1, name: 'ada' }
    });

    await comments({ mine: true });

    expect(said.out).toContain('#t2');
    expect(said.out).toContain('→ @ada');
    expect(said.out).not.toContain('#t1');
    expect(new URLSearchParams(platform.comments.asked[0]).get('mine')).toBe('true');
  });

  it('says a guest and a thread shared with the client, waiting for the team’s approval', async () => {
    platform.comments.threads.push({
      ...thread('t1', 'open'),
      visibility: 'shared',
      approval: 'pending',
      messages: [{ id: 'g', author: { userId: null, name: 'Carla' }, at: 1, body: 'Too small', guest: true }]
    });

    await comments({});

    expect(said.out).toContain('shared with the client');
    expect(said.out).toContain('a guest wrote here: approve it in the builder');
    expect(said.out).toContain('Carla (guest):');
  });

  it('says it when nothing waits', async () => {
    await comments({});

    expect(said.out).toContain('Nothing waiting on Shop.');
  });
});

describe('plitzi space comment', () => {
  it('replies, then marks the thread addressed', async () => {
    platform.comments.threads.push(thread('t1', 'in-progress'));

    await comment('t1', { reply: 'Warmed it', addressed: true });

    expect(platform.comments.asked).toEqual(['POST replies {"body":"Warmed it"}', 'PUT status {"status":"addressed"}']);
    expect(said.out).toContain('addressed');
    expect(said.out).toContain('Warmed it');
    expect(process.exitCode).toBeUndefined();
  });

  it('refuses two statuses at once, or nothing to do, before asking the platform', async () => {
    await comment('t1', { addressed: true, resolve: true });
    expect(said.err).toContain('One status at a time');

    await comment('t1', {});
    expect(said.err).toContain('Say what to do with the thread');
    expect(platform.comments.asked).toEqual([]);
    expect(process.exitCode).toBe(1);
  });

  it('assigns a thread by name, without case, and to nobody', async () => {
    platform.comments.threads.push(thread('t1', 'open'));

    await comment('t1', { assign: '@bruno' });
    expect(platform.comments.asked.at(-1)).toBe('PUT assignee {"userId":2}');
    expect(said.out).toContain('→ @Bruno');

    await comment('t1', { unassign: true });
    expect(platform.comments.asked.at(-1)).toBe('PUT assignee {"userId":null}');
  });

  it('refuses a name nobody here has, saying who may be given it', async () => {
    platform.comments.threads.push(thread('t1', 'open'));

    await comment('t1', { assign: 'carla' });

    expect(said.err).toContain('carla does not reach this space: assign it to one of ada, Bruno.');
    expect(platform.comments.asked.some(asked => asked.startsWith('PUT'))).toBe(false);
    expect(process.exitCode).toBe(1);
  });

  it('says the platform’s words for a thread it does not hold', async () => {
    await comment('gone', { claim: true });

    expect(said.err).toContain('There is no comment thread "gone" in this space.');
    expect(process.exitCode).toBe(1);
  });
});
