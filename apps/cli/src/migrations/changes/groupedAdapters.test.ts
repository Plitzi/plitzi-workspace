import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { groupedAdapters } from './groupedAdapters';
import { runMigrations } from '../run';

describe('groupedAdapters', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-grouped-adapters-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('says each name a server no longer takes, where it goes now, and writes none of them', async () => {
    const source = [
      "import { createPlatform } from '@plitzi/sdk-server/platform';",
      '',
      'createPlatform({',
      '  adapters: { getSpaceDeployment, getOfflineData },',
      "  frameOptions: 'DENY',",
      '  action: { lookups }',
      '});',
      ''
    ].join('\n');
    await write('src/main.ts', source);

    const said = await runMigrations({ root, lastUpgraded: undefined }, [groupedAdapters], { write: true });

    expect(said.map(({ line, what }) => ({ line, what: what.split(' — ')[0] }))).toEqual([
      { line: 4, what: 'getSpaceDeployment is adapters.space.resolve now' },
      { line: 4, what: 'getOfflineData is adapters.space.document now' },
      { line: 5, what: 'frameOptions is security.frameOptions now' },
      { line: 6, what: 'lookups is adapters.space' }
    ]);
    expect(await fs.readFile(path.join(root, 'src/main.ts'), 'utf-8')).toBe(source);
  });

  it('leaves a file that imports no server package alone', async () => {
    await write('src/lib/space.ts', 'export const lookups = { getOfflineData: 1 };\n');

    expect(await runMigrations({ root, lastUpgraded: undefined }, [groupedAdapters], { write: false })).toEqual([]);
  });
});
