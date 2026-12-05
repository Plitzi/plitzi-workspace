import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { notFoundPageType } from './notFoundPageType';
import { runMigrations } from '../run';

describe('notFoundPageType', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));
  const read = (file: string) => fs.readFile(path.join(root, file), 'utf-8');

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-not-found-type-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('makes the page at * the 404 page by its type, and only when asked', async () => {
    const source = [
      "import type { PageSpec } from '@plitzi/sdk-authoring';",
      '',
      "export const notFound: PageSpec = { id: 'not-found', name: 'Not found', slug: '*', body: [] };",
      ''
    ].join('\n');
    await write('src/space/pages/notFound.ts', source);

    const shown = await runMigrations({ root, lastUpgraded: undefined }, [notFoundPageType], { write: false });
    expect(shown).toEqual([expect.objectContaining({ line: 3, writable: true, written: false })]);
    expect(await read('src/space/pages/notFound.ts')).toBe(source);

    await runMigrations({ root, lastUpgraded: undefined }, [notFoundPageType], { write: true });
    expect(await read('src/space/pages/notFound.ts')).toBe(source.replace("slug: '*'", "type: 'notFound'"));
  });

  it('leaves a page answering a subtree, and anything outside the space', async () => {
    const subtree = "export const docs = { name: 'Docs', slug: 'docs/*', body: [] };\n";
    const own = "export const route = { slug: '*' };\n";
    await write('src/space/pages/docs.ts', subtree);
    await write('src/server/routes.ts', own);

    expect(await runMigrations({ root, lastUpgraded: undefined }, [notFoundPageType], { write: true })).toEqual([]);
    expect(await read('src/space/pages/docs.ts')).toBe(subtree);
    expect(await read('src/server/routes.ts')).toBe(own);
  });
});
