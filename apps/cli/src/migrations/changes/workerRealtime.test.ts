import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { workerRealtime } from './workerRealtime';
import { runMigrations } from '../run';

describe('workerRealtime', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));
  const read = (file: string) => fs.readFile(path.join(root, file), 'utf-8');

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-worker-realtime-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('says each realtime a worker is given — written out or shorthand — and writes none of them', async () => {
    const source = [
      "import { createWorker } from '@plitzi/sdk-actions/worker';",
      '',
      'const worker = createWorker({',
      '  adapters,',
      "  realtime: { transport: 'websocket' },",
      '  action: { jobs: { queue } }',
      '});',
      'const other = createWorker({ adapters, realtime });',
      ''
    ].join('\n');
    await write('src/worker.ts', source);

    const said = await runMigrations({ root, lastUpgraded: undefined }, [workerRealtime], { write: true });

    expect(said.map(({ line, writable }) => ({ line, writable }))).toEqual([
      { line: 5, writable: false },
      { line: 8, writable: false }
    ]);
    expect(said[0]?.what).toContain('the page servers serve the channels');
    expect(await read('src/worker.ts')).toBe(source);
  });

  it('leaves a page server’s realtime, and a worker given none', async () => {
    const pages =
      "createPlatform({ adapters, realtime: { transport: 'websocket' } });\ncreateWorker({ adapters, redis });\n";
    await write('src/main.ts', pages);

    expect(await runMigrations({ root, lastUpgraded: undefined }, [workerRealtime], { write: true })).toEqual([]);
  });
});
