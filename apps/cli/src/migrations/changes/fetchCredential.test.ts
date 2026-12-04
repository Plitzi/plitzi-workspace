import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fetchCredential } from './fetchCredential';
import { runMigrations } from '../run';

describe('fetchCredential', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-fetch-credential-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('says each request of a function that names a credential the old way, and writes none of them', async () => {
    const source = [
      'export const charge = (ctx) =>',
      "  ctx.fetch('https://api.stripe.com/v1/charges', {",
      "    credential: 'stripe',",
      "    headers: { authorization: 'Bearer {{ credential.apiKey }}' }",
      '  });',
      ''
    ].join('\n');
    await write('src/functions/charge.ts', source);

    const said = await runMigrations({ root, lastUpgraded: undefined }, [fetchCredential], { write: true });

    expect(said.map(({ line, writable }) => ({ line, writable }))).toEqual([
      { line: 3, writable: false },
      { line: 4, writable: false }
    ]);
    expect(said[0].what).toContain("credential: { name: 'stripe', headers: { authorization: 'Bearer {{ apiKey }}' } }");
    expect(await fs.readFile(path.join(root, 'src/functions/charge.ts'), 'utf-8')).toBe(source);
  });

  it('leaves a space’s documents alone: an action’s step and a connector still write `{{ credential.<key> }}`', async () => {
    await write(
      'src/actions/charge.ts',
      "export const step = { task: 'http.request', credential: 'stripe', headers: '{\"authorization\": \"Bearer {{ credential.apiKey }}\"}' };\n"
    );
    await write('src/functions/clean.ts', "export const read = (ctx) => ctx.fetch('https://example.com/');\n");

    expect(await runMigrations({ root, lastUpgraded: undefined }, [fetchCredential], { write: false })).toEqual([]);
  });
});
