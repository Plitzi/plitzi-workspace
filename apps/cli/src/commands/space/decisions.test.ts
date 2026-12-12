import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeConnection } from '../../account/connection';
import { fakePlatform } from '../../tests/fakePlatform';

import type { FakePlatform } from '../../tests/fakePlatform';

/** `plitzi space decisions` and `plitzi space decision`: the space's decisions read, and one kept as the person. */

let platform: FakePlatform;
let home: string;
const said = { out: '', err: '' };

vi.mock('../../account/oauth', async importOriginal => ({
  ...(await importOriginal<typeof import('../../account/oauth')>()),
  openBrowser: () => undefined
}));

const { decision, decisions } = await import('./decisions');

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-decisions-'));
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

describe('plitzi space decision and decisions', () => {
  it('says there are none yet, keeps one with what it is about, and lists it', async () => {
    await decisions({});
    expect(said.out).toContain('No decision kept on Shop yet.');

    await decision('Prices without tax', { why: 'The client sells to businesses.', page: 'home' });
    expect(process.exitCode).toBeUndefined();
    expect(platform.handover.asked.at(-1)).toContain(
      '{"title":"Prices without tax","body":"The client sells to businesses.","pageId":"home"}'
    );
    expect(said.out).toContain('Kept, as yours');

    said.out = '';
    await decisions({});
    expect(said.out).toContain('Prices without tax');
    expect(said.out).toContain('ada via Plitzi CLI');
    expect(said.out).toContain('about the page home');
    expect(said.out).toContain('The client sells to businesses.');
  });

  it('reads the why from a file, and changes a decision by its id', async () => {
    const file = path.join(home, 'why.md');
    await fs.writeFile(file, 'Inter only:\nthe brand book rules out a serif.');

    await decision('One typeface', { whyFile: file, id: 'd7', json: true });

    expect(platform.handover.asked.at(-1)).toContain('"id":"d7"');
    expect(JSON.parse(said.out) as unknown).toMatchObject({
      note: { id: 'd7', body: expect.stringContaining('serif') as unknown }
    });
  });

  it('asks for exactly one why, one thing it is about, and says the platform’s refusal', async () => {
    await decision('No why', {});
    expect(said.err).toContain('--why "<text>" or --why-file <file>');

    await decision('Both', { why: 'a', page: 'home', element: 'hero' });
    expect(said.err).toContain('--page or --element, not both');

    await decision('Unreadable', { whyFile: path.join(home, 'missing.md') });
    expect(said.err).toContain('cannot be read');

    await decision('Blank', { why: '  ' });
    expect(said.err).toContain('The note is text of 1 to 5000 characters.');
    expect(process.exitCode).toBe(1);
  });
});
