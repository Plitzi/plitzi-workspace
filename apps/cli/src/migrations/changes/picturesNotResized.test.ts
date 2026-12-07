import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { picturesNotResized } from './picturesNotResized';
import { runMigrations } from '../run';

describe('picturesNotResized', () => {
  let root = '';
  const write = (file: string, text: string) =>
    fs
      .mkdir(path.dirname(path.join(root, file)), { recursive: true })
      .then(() => fs.writeFile(path.join(root, file), text));
  const read = (file: string) => fs.readFile(path.join(root, file), 'utf-8');

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-pictures-not-resized-'));
  });

  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  it('says the server’s images and each image’s sizes and resize, and writes none of them', async () => {
    const options = [
      "import type { ProjectServerOptions } from '@plitzi/sdk-server/project';",
      '',
      'const serverOptions: ProjectServerOptions = {',
      "  images: { domains: ['images.example.com'] },",
      '  rsc: { elementTimeoutMs: 5000 }',
      '};',
      ''
    ].join('\n');
    const page = [
      "import { image } from '@plitzi/sdk-authoring';",
      '',
      'export const hero = image({',
      "  src: 'https://images.example.com/a.jpg',",
      "  sizes: '(max-width: 48rem) 100vw, 360px',",
      '  resize: false',
      '});',
      ''
    ].join('\n');
    await write('src/config/serverOptions.ts', options);
    await write('src/space/pages/home.ts', page);

    const said = await runMigrations({ root, lastUpgraded: undefined }, [picturesNotResized], { write: true });

    expect(said.map(({ file, line, writable }) => ({ file, line, writable }))).toEqual([
      { file: 'src/config/serverOptions.ts', line: 4, writable: false },
      { file: 'src/space/pages/home.ts', line: 5, writable: false },
      { file: 'src/space/pages/home.ts', line: 6, writable: false }
    ]);
    expect(said[0]?.what).toContain('resizes no picture');
    expect(await read('src/config/serverOptions.ts')).toBe(options);
    expect(await read('src/space/pages/home.ts')).toBe(page);
  });

  it('says each raw-markup element a project still writes', async () => {
    await write(
      'src/space/pages/home.ts',
      "export const logo = blockHtml({ content: '<svg/>' });\nconst x = nodeHtml({});\n"
    );

    const said = await runMigrations({ root, lastUpgraded: undefined }, [picturesNotResized], { write: true });

    expect(said.map(({ line }) => line)).toEqual([1, 2]);
    expect(said[0]?.what).toContain('an `svg`');
  });

  it('leaves an `images` that is not a server’s option, and a style’s `sizes`', async () => {
    await write('src/data/gallery.ts', "export const gallery = { images: ['a.jpg', 'b.jpg'] };\n");
    await write(
      'src/space/styles.ts',
      "export const card = styles('card', { css: { desktop: { sizes: 'auto' } } });\nimage({ src: '/a.jpg' });\n"
    );

    expect(await runMigrations({ root, lastUpgraded: undefined }, [picturesNotResized], { write: false })).toEqual([]);
  });
});
