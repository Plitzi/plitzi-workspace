import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeConnection } from '../../account/connection';
import { fakePlatform } from '../../tests/fakePlatform';

import type { FakePlatform } from '../../tests/fakePlatform';
import type { SketchPage } from '@plitzi/sdk-shared/sketch';

/** `plitzi space sketches` and `plitzi space sketch`: a space's sketches, read as lines and deleted, as the person. */

let platform: FakePlatform;
let home: string;
const said = { out: '', err: '' };

vi.mock('../../account/oauth', async importOriginal => ({
  ...(await importOriginal<typeof import('../../account/oauth')>()),
  openBrowser: () => undefined
}));

const { sketch, sketchDelete, sketches } = await import('./sketches');

const author = { userId: 1, name: 'ada' };

const page: SketchPage = {
  id: 'home',
  sketchId: 's1',
  title: 'Home',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: {
    title: {
      id: 'title',
      parentId: 'home',
      type: 'object',
      kind: 'heading',
      text: 'Simple pricing',
      box: { x: 120, y: 100, width: 600, height: 60, rotation: 0 },
      z: 1,
      version: 2,
      look: { color: 'primary' }
    }
  },
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
};

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-sketches-'));
  process.env.XDG_CONFIG_HOME = path.join(home, 'config');
  platform = await fakePlatform();
  platform.valid.add('live');
  await writeConnection({
    api: platform.api,
    grant: { clientId: 'c', accessToken: 'live' },
    space: { id: 3, name: 'Shop', permanentUrl: 'shop' }
  });
  platform.sketches.kept.push({
    sketch: {
      id: 's1',
      title: 'Pricing ideas',
      pageIds: ['home'],
      notes: [],
      references: [],
      flows: [],
      createdBy: author,
      createdAt: 1,
      updatedBy: author,
      updatedAt: 1
    },
    pages: [page]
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

describe('plitzi space sketches', () => {
  it('lists the space’s sketches and how to read one', async () => {
    await sketches({});

    expect(said.out).toContain('Pricing ideas');
    expect(said.out).toContain('s1 · 1 page');
    expect(said.out).toContain('plitzi space sketch <id>');
  });
});

describe('plitzi space sketch', () => {
  it('reads a sketch, and a page as a line per layer and object with its version', async () => {
    await sketch('s1', {});
    expect(said.out).toContain('sketch s1 "Pricing ideas" — 1 page, 0 flows');

    said.out = '';
    await sketch('s1', { page: 'home' });
    expect(said.out).toContain('- title heading "Simple pricing" at (120, 100) 600×60 [colour primary; z 1; v2]');
  });

  it('says a page the sketch does not have', async () => {
    await sketch('s1', { page: 'nope' });

    expect(said.err).toContain('The sketch has no page nope');
    expect(process.exitCode).not.toBeUndefined();
  });

  it('deletes only when told it cannot be undone, and says what went', async () => {
    await sketchDelete('s1', {});
    expect(platform.sketches.asked).toEqual([]);

    await sketchDelete('s1', { yes: true });
    expect(said.out).toContain('Deleted s1: 1 pages and 0 pictures, for good.');
    expect(platform.sketches.kept).toEqual([]);
  });
});
