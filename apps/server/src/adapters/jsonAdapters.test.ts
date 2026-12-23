import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createJsonAdapters } from './jsonAdapters';
import { offlineDataOf, oneEmptyPage } from '../modules/ssr/tests/offlineData';

const spaceWithTitle = (title: string) => ({ schema: { settings: { title } }, style: {} });

let dir: string;
let file: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'json-adapters-'));
  file = path.join(dir, 'space.json');
  writeFileSync(file, JSON.stringify(spaceWithTitle('first')));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('createJsonAdapters — reading the space', () => {
  it('parses the file once while it has not changed', async () => {
    const { space } = createJsonAdapters({ offlineData: file });

    const first = await space.document(1, { environment: 'production' });
    const second = await space.document(1, { environment: 'production' });

    expect(second).toBe(first);
  });

  it('reads the file again once it was edited', async () => {
    const { space } = createJsonAdapters({ offlineData: file });
    await space.document(1, { environment: 'production' });

    writeFileSync(file, JSON.stringify(spaceWithTitle('edited by hand')));
    const later = new Date(Date.now() + 5000);
    utimesSync(file, later, later);

    expect(await space.document(1, { environment: 'production' })).toMatchObject({
      schema: { settings: { title: 'edited by hand' } }
    });
  });

  it('reads again after its own save, even when size and mtime cannot tell', async () => {
    const stamp = new Date('2026-01-01T00:00:00Z');
    writeFileSync(file, JSON.stringify(spaceWithTitle('first'), null, 2));
    utimesSync(file, stamp, stamp);
    const { space, authoring } = createJsonAdapters({ offlineData: file });
    const read = await space.document(1, { environment: 'main' });
    if (!read) {
      throw new Error('the space did not load');
    }

    // The same bytes, stamped with the same time: what a save inside the same clock tick looks like to a stat.
    await authoring?.schema?.save?.(1, { environment: 'main' }, { ...read.schema }, { batch: 'test' }, read.schema);
    utimesSync(file, stamp, stamp);

    const after = await space.document(1, { environment: 'main' });

    expect(after).not.toBe(read);
    expect(after).toEqual(read);
  });
});

describe('createJsonAdapters — the MCP over the same file', () => {
  it('reads the schema and the style out of it', async () => {
    const { authoring } = createJsonAdapters({ offlineData: file });

    expect(await authoring?.schema?.get(1, { environment: 'main' })).toEqual({ settings: { title: 'first' } });
    expect(await authoring?.style?.get(1, { environment: 'main' })).toEqual({});
  });

  it('writes each document back without touching the other', async () => {
    const { space, authoring } = createJsonAdapters({ offlineData: file });
    const read = await space.document(1, { environment: 'main' });
    if (!read) {
      throw new Error('the space did not load');
    }

    await authoring?.schema?.save?.(
      1,
      { environment: 'main' },
      { ...read.schema, settings: { ...read.schema.settings, customCss: '.saved{}' } },
      { batch: 'test' },
      read.schema
    );
    await authoring?.style?.save?.(
      1,
      { environment: 'main' },
      { ...read.style, cache: '.a{}' },
      { batch: 'test' },
      read.style
    );

    expect(await space.document(1, { environment: 'main' })).toEqual({
      schema: { settings: { title: 'first', customCss: '.saved{}' } },
      style: { cache: '.a{}' }
    });
  });

  it('serves what a function answers on every request: documents a process replaces while it runs', async () => {
    const titled = (title: string) =>
      offlineDataOf({ ...oneEmptyPage, definition: { name: title, permanentUrl: 'held' } });
    let held = titled('authored at boot');
    const { space, authoring } = createJsonAdapters({ offlineData: () => held });

    expect(await space.document(1, { environment: 'main' })).toBe(held);
    held = titled('authored again');

    expect((await authoring?.schema?.get(1, { environment: 'main' }))?.definition.name).toBe('authored again');
  });

  it('reads the file a function answers with a path', async () => {
    const asked: [number, string, number | undefined][] = [];
    const { space } = createJsonAdapters({
      offlineData: (spaceId, environment, revision) => {
        asked.push([spaceId, environment, revision]);

        return file;
      }
    });

    expect(await space.document(3, { environment: 'production' }, 7)).toMatchObject({
      schema: { settings: { title: 'first' } }
    });
    expect(asked).toEqual([[3, 'production', 7]]);
  });

  it('refuses to save a space a function answered held in memory, and writes nothing', async () => {
    const held = offlineDataOf();
    const { authoring } = createJsonAdapters({ offlineData: () => held });

    await expect(
      authoring?.schema?.save?.(
        1,
        { environment: 'main' },
        { ...held.schema, pages: [] },
        { batch: 'test' },
        held.schema
      )
    ).rejects.toThrow('held in memory, not in a file');
    expect(held.schema).toBe(oneEmptyPage);
  });

  it('offers no write for a space it was handed rather than a file', () => {
    const adapters = createJsonAdapters({ offlineData: offlineDataOf() });

    expect(adapters.authoring?.schema?.save).toBeUndefined();
    expect(adapters.authoring?.style?.save).toBeUndefined();
  });
});
