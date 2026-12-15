import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeConnection } from '../../account/connection';
import { fakePlatform } from '../../tests/fakePlatform';

import type { FakePlatform } from '../../tests/fakePlatform';

/**
 * `plitzi space reviews`, `plitzi space review` and `plitzi space delivery-notes`: reviews read and asked for, a snapshot's
 * delivery notes read and written — as the person, never a verdict nor a delivery.
 */

let platform: FakePlatform;
let home: string;
const said = { out: '', err: '' };

vi.mock('../../account/oauth', async importOriginal => ({
  ...(await importOriginal<typeof import('../../account/oauth')>()),
  openBrowser: () => undefined
}));

const { deliveryNotes, review, reviews } = await import('./reviews');

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-reviews-'));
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

describe('plitzi space review and reviews', () => {
  it('asks a review of the people named, and lists where each stands', async () => {
    await review(undefined, { branch: 'spring-menu', reviewer: ['ana'], note: 'The menu is in' });

    expect(process.exitCode).toBeUndefined();
    expect(platform.handover.asked[0]).toContain('"branch":"spring-menu"');
    expect(platform.handover.asked[0]).not.toContain('branch:');
    expect(said.out).toContain('the branch spring-menu at change #4');

    said.out = '';
    await reviews({ status: 'open' });
    expect(said.out).toContain('waiting for 1 approval of the team');
    expect(said.out).toContain('asked by ada of ana: The menu is in');
    expect(platform.handover.asked.at(-1)).toContain('status=open');
  });

  it('asks what to review when it names neither a snapshot nor a branch, or both', async () => {
    await review(undefined, {});
    expect(process.exitCode).toBe(1);
    process.exitCode = undefined;
    await review('production', { branch: 'spring-menu' });

    expect(process.exitCode).toBe(1);
    expect(said.err).toContain('--branch');
    expect(platform.handover.asked).toEqual([]);
  });

  it('says why a review was not asked, in the platform’s words', async () => {
    await review('production', { reviewer: ['nobody'] });

    expect(process.exitCode).toBe(1);
    expect(said.err).toContain('who may: ana');
  });
});

describe('plitzi space delivery-notes', () => {
  it('reads the notes a delivery starts from, and writes them from a file for whoever delivers it', async () => {
    await deliveryNotes('production', '4', {});
    expect(said.out).toContain('New pages: Menu.');
    expect(said.out).toContain('--write <file>');

    const file = path.join(home, 'notes.md');
    await fs.writeFile(file, 'Spring is here.');
    said.out = '';
    await deliveryNotes('production', '4', { write: file });
    expect(process.exitCode).toBeUndefined();
    expect(platform.handover.notes).toBe('Spring is here.');
    expect(said.out).toContain('Written by ada');
  });

  it('writes notes only for a snapshot named', async () => {
    await deliveryNotes(undefined, undefined, { write: 'notes.md' });

    expect(process.exitCode).toBe(1);
    expect(platform.handover.asked).toEqual([]);
  });
});
