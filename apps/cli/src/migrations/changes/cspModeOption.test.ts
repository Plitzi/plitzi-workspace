import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { cspModeOption } from './cspModeOption';
import { runMigrations } from '../run';

describe('cspModeOption', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));
  const read = (file: string) => fs.readFile(path.join(root, file), 'utf-8');

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-csp-mode-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('renames the option where the server is imported, and leaves scriptPolicyReport', async () => {
    const source = [
      "import type { ProjectServerOptions } from '@plitzi/sdk-server/project';",
      '',
      "export const serverOptions: ProjectServerOptions = { security: { scriptPolicy: 'enforce' } };",
      'export const metering = { scriptPolicyReport: () => Promise.resolve() };',
      ''
    ].join('\n');
    await write('src/config/serverOptions.ts', source);

    await runMigrations({ root, lastUpgraded: undefined }, [cspModeOption], { write: true });
    expect(await read('src/config/serverOptions.ts')).toBe(source.replace('scriptPolicy:', 'cspMode:'));
  });

  it('leaves a scriptPolicy of the project’s own', async () => {
    const own = "export const scriptPolicy = 'mine';\n";
    await write('src/space/own.ts', own);

    expect(await runMigrations({ root, lastUpgraded: undefined }, [cspModeOption], { write: true })).toEqual([]);
    expect(await read('src/space/own.ts')).toBe(own);
  });
});
