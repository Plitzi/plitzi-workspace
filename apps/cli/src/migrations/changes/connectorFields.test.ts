import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { connectorFields } from './connectorFields';
import { runMigrations } from '../run';

const manifest = {
  baseUrl: 'https://cms.example.com',
  endpoints: { read: { list: { path: '/posts' } } },
  fields: { title: 'text' }
};

describe('connectorFields', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));
  const found = async (lastUpgraded?: string) =>
    (await runMigrations({ root, lastUpgraded }, [connectorFields], { write: true })).map(
      ({ file, line, writable }) => ({
        file,
        line,
        writable
      })
    );

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-connector-fields-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('says each connector that names its fields, in TypeScript and in the JSON of a project made from a space', async () => {
    const code = [
      'export const blog = {',
      "  baseUrl: 'https://cms.example.com',",
      "  endpoints: { read: { list: { path: '/posts' } } },",
      "  fields: { title: 'text' }",
      '};',
      ''
    ].join('\n');
    const json = JSON.stringify({ id: 'blog', name: 'Blog', manifest }, null, 2);
    await write('src/config/blog.ts', code);
    await write('src/connectors/blog.json', json);

    expect(await found()).toEqual([
      { file: path.join('src', 'config', 'blog.ts'), line: 4, writable: false },
      expect.objectContaining({ file: path.join('src', 'connectors', 'blog.json'), writable: false })
    ]);
    expect(await fs.readFile(path.join(root, 'src/config/blog.ts'), 'utf-8')).toBe(code);
    expect(await fs.readFile(path.join(root, 'src/connectors/blog.json'), 'utf-8')).toBe(json);
  });

  it('leaves a connector that sends every field, any other `fields`, and a project already told', async () => {
    const { baseUrl, endpoints } = manifest;
    await write('src/connectors/open.json', JSON.stringify({ manifest: { baseUrl, endpoints } }));
    await write('src/space/form.ts', "export const form = { fields: { title: 'text' } };\n");
    // The project's data is not its source, whatever it looks like.
    await write('src/data/blog.json', JSON.stringify(manifest));
    expect(await found()).toEqual([]);

    await write('src/connectors/blog.json', JSON.stringify({ manifest }));
    expect(await found('0.40.21')).toHaveLength(1);
    expect(await found('0.40.22')).toEqual([]);
  });
});
