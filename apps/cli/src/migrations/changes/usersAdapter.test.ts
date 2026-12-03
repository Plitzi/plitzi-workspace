import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { usersAdapter } from './usersAdapter';
import { runMigrations } from '../run';

describe('usersAdapter', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-users-adapter-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('says each place that gives the server its people the old way, and writes none of them', async () => {
    const source = [
      "import { createAuth } from '@plitzi/sdk-server/auth';",
      '',
      'export const serverOptions = {',
      '  auth: createAuth({ tokens, secret, adapters: store.authAdapters }),',
      '  spaceAccounts: { authOf }',
      '};',
      ''
    ].join('\n');
    await write('src/config/serverOptions.ts', source);

    const said = await runMigrations({ root, lastUpgraded: undefined }, [usersAdapter], { write: true });

    expect(said.map(({ line, writable }) => ({ line, writable }))).toEqual([
      { line: 4, writable: false },
      { line: 4, writable: false },
      { line: 5, writable: false }
    ]);
    expect(said[0].what).toMatch(/^createAuth takes \{ users, \.\.\.settings \} now/);
    expect(await fs.readFile(path.join(root, 'src/config/serverOptions.ts'), 'utf-8')).toBe(source);
  });

  it('says each option of a page server’s sessions now said in auth, and writes none of them', async () => {
    const source = [
      "import type { ProjectServerOptions } from '@plitzi/sdk-server/project';",
      '',
      'export const serverOptions: ProjectServerOptions = {',
      "  sessionRenewal: { url: 'https://api.example.com/auth/refresh' },",
      "  authCookie: { name: 'acme_session' },",
      '  loginPath: false',
      '};',
      ''
    ].join('\n');
    await write('src/config/serverOptions.ts', source);

    const said = await runMigrations({ root, lastUpgraded: undefined }, [usersAdapter], { write: true });

    expect(said.map(({ line, what }) => ({ line, what: what.split(':')[0] }))).toEqual([
      { line: 4, what: 'sessionRenewal is auth.renewal' },
      { line: 5, what: 'authCookie is auth.cookie alone' },
      { line: 6, what: 'loginPath, logoutPath, logoutEverywherePath and exchangePath are gone' }
    ]);
    expect(await fs.readFile(path.join(root, 'src/config/serverOptions.ts'), 'utf-8')).toBe(source);
  });

  it('leaves a project’s own createAuth alone, where nothing of the server is imported', async () => {
    await write('src/lib/auth.ts', 'export const createAuth = () => ({});\ncreateAuth();\n');

    expect(await runMigrations({ root, lastUpgraded: undefined }, [usersAdapter], { write: false })).toEqual([]);
  });
});
