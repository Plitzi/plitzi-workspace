import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pull, verdictOf } from './pull';
import { writeConnection } from '../../account/connection';
import { fakePlatform } from '../../tests/fakePlatform';
import { readOrigin } from '../project/spaceOrigin';

import type { FakePlatform } from '../../tests/fakePlatform';

/** `plitzi space pull`: a project made from a space, brought up to date with it without undoing what was done here. */

const { default: create } = await import('../project/create');

let platform: FakePlatform;
let home: string;
let project: string;

const read = (file: string): Promise<string> => fs.readFile(path.join(project, file), 'utf-8');

const write = async (file: string, text: string): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(project, file)), { recursive: true });
  await fs.writeFile(path.join(project, file), text);
};

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-pull-'));
  process.env.XDG_CONFIG_HOME = path.join(home, 'config');
  platform = await fakePlatform();
  platform.valid.add('live');
  platform.shop.pages = {
    'index.ts': "import { homePage } from './pages/home.ts';\nexport const shop = { pages: [homePage] };\n",
    'pages/home.ts': "export const homePage = { name: 'Home' };\n",
    'pages/about.ts': "export const aboutPage = { name: 'About' };\n"
  };
  platform.functions = { files: { 'index.ts': 'export default {};\n' }, version: 'v1' };
  await writeConnection({ api: platform.api, grant: { clientId: 'c', accessToken: 'live' } });
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  process.exitCode = undefined;

  project = path.join(home, 'board');
  await create(project, { source: 'local', packageManager: 'npm', install: false, api: platform.api, from: 'shop' });
  vi.spyOn(process, 'cwd').mockReturnValue(project);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await platform.close();
  delete process.env.XDG_CONFIG_HOME;
  process.exitCode = undefined;
  await fs.rm(home, { recursive: true, force: true });
});

describe('what a pull does to one file', () => {
  it('writes what changed on the space alone, keeps what changed here alone, and stops at what changed on both', () => {
    expect(verdictOf({ given: 'b', was: 'a', here: 'a' })).toBe('write');
    expect(verdictOf({ given: 'a', was: 'a', here: 'c' })).toBe('keep');
    expect(verdictOf({ given: 'b', was: 'a', here: 'c' })).toBe('conflict');
    expect(verdictOf({ given: 'b', was: 'a', here: 'b' })).toBe('same');
  });

  it('gives a new file, and takes back one the space dropped — unless it was changed here', () => {
    expect(verdictOf({ given: 'a' })).toBe('write');
    expect(verdictOf({ was: 'a', here: 'a' })).toBe('remove');
    expect(verdictOf({ was: 'a', here: 'c' })).toBe('keep');
    expect(verdictOf({ here: 'c' })).toBe('same');
  });

  it('leaves a file deleted here deleted, while the space leaves it be', () => {
    expect(verdictOf({ given: 'a', was: 'a' })).toBe('keep');
    expect(verdictOf({ given: 'b', was: 'a' })).toBe('conflict');
  });

  it('never claims a file of the project’s own the space now gives too', () => {
    expect(verdictOf({ given: 'a', here: 'c' })).toBe('conflict');
  });
});

describe('plitzi space pull', () => {
  it('remembers where the project came from and what it was given', async () => {
    const origin = await readOrigin(project);

    expect(origin).toMatchObject({ api: platform.api, space: { id: 3, permanentUrl: 'shop' }, source: 'local' });
    expect(Object.keys(origin?.files ?? {})).toEqual(
      expect.arrayContaining(['src/space/pages/home.ts', 'src/actions/index.ts', 'public/assets/prices.json'])
    );
    expect(JSON.parse(await read('.plitzi/functions.json'))).toMatchObject({ space: 3, version: 'v1' });
  });

  it('brings what changed on the space, and keeps what changed here', async () => {
    platform.shop.pages['pages/home.ts'] = "export const homePage = { name: 'Home, again' };\n";
    delete platform.shop.pages['pages/about.ts'];
    platform.shop.pages['pages/blog.ts'] = "export const blogPage = { name: 'Blog' };\n";
    platform.shop.dependencies = { zod: '^4.0.0' };
    platform.functions = { files: { 'index.ts': 'export default { feed: {} };\n' }, version: 'v2' };
    await write('src/space/index.ts', '// mine\nexport const shop = {};\n');

    await pull({});

    expect(process.exitCode).toBeUndefined();
    expect(await read('src/space/pages/home.ts')).toContain('Home, again');
    expect(await read('src/space/pages/blog.ts')).toContain('Blog');
    await expect(read('src/space/pages/about.ts')).rejects.toThrow();
    expect(await read('src/space/index.ts')).toContain('// mine');
    expect(JSON.parse(await read('package.json'))).toMatchObject({ dependencies: { zod: '^4.0.0' } });
    expect(await read('src/functions/index.ts')).toContain('feed');
    expect(JSON.parse(await read('.plitzi/functions.json'))).toMatchObject({ version: 'v2' });
  });

  it('brings the space’s data to src/data/, with its CDN addresses as the project’s paths', async () => {
    platform.data = {
      files: { 'products.json': `{"map":"${platform.api}/files/shop/assets/prices.json"}`, 'shop/stock.json': '[]' },
      version: 'd1'
    };

    await pull({});

    expect(process.exitCode).toBeUndefined();
    expect(JSON.parse(await read('src/data/products.json'))).toEqual({ map: '/assets/prices.json' });
    expect(await read('src/data/shop/stock.json')).toBe('[]');
    expect((await readOrigin(project))?.data).toBe('d1');
  });

  it('brings what the space tells its agents: its notes in SPACE.md, its skills beside the CLI’s', async () => {
    const skill = '---\nname: tone\ndescription: "Use it for any text."\n---\n\nShort sentences.\n';
    platform.instructions = {
      files: { 'AGENTS.md': 'Call them guests.\n', 'skills/tone/SKILL.md': skill },
      version: 'i1'
    };

    await pull({});

    expect(process.exitCode).toBeUndefined();
    expect(await read('SPACE.md')).toBe('Call them guests.\n');
    // Under a name that says whose it is, in the folder and in the file: Claude Code refuses one that differ.
    expect(await read('.claude/skills/space-tone/SKILL.md')).toContain('name: space-tone');
    expect((await readOrigin(project))?.instructions).toBe('i1');

    platform.instructions = { files: { 'AGENTS.md': 'Call them guests.\n' }, version: 'i2' };
    await pull({});

    await expect(read('.claude/skills/space-tone/SKILL.md')).rejects.toThrow();
    expect((await readOrigin(project))?.instructions).toBe('i2');
  });

  it('keeps a change here to the data, and the data version it was made from', async () => {
    platform.data = { files: { 'products.json': '[]' }, version: 'd1' };
    await pull({});
    await write('src/data/products.json', '[{"id":1}]');
    platform.data = { files: { 'products.json': '[]', 'more.json': '{}' }, version: 'd2' };

    await pull({});

    expect(await read('src/data/products.json')).toBe('[{"id":1}]');
    expect(await read('src/data/more.json')).toBe('{}');
    // Still what the change was made from: a push of it is refused if the space's moved on, never silently over it.
    expect((await readOrigin(project))?.data).toBe('d1');
  });

  it('says with --dry-run what it would write, remove and keep, and touches nothing', async () => {
    platform.shop.pages['pages/home.ts'] = "export const homePage = { name: 'Home, again' };\n";
    delete platform.shop.pages['pages/about.ts'];
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
    const before = await read('src/space/pages/home.ts');

    await pull({ dryRun: true });

    expect(said.join('\n')).toContain('~ src/space/pages/home.ts');
    expect(said.join('\n')).toContain('- src/space/pages/about.ts');
    expect(await read('src/space/pages/home.ts')).toBe(before);
    expect(await read('src/space/pages/about.ts')).toBeDefined();
  });

  // A pull after a push called five files "changed here, kept": the project laid the space out its own way, the export
  // another — the same draft either way.
  it('leaves the space’s files be while its draft is as the project last had it, however the project lays them out', async () => {
    await write(
      'src/space/pages/home.ts',
      "import { hero } from './home/hero.ts';\nexport const homePage = { name: 'Home', body: [hero] };\n"
    );
    await write('src/space/pages/home/hero.ts', "export const hero = { type: 'container' };\n");
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));

    await pull({ dryRun: true });

    expect(said.join('\n')).toContain(
      "= the space's pages, styles, actions and connectors — its draft is as this project last had it"
    );
    expect(said.join('\n')).not.toContain('changed here, kept');
    expect(said.join('\n')).not.toContain('src/space/pages/about.ts');
  });

  it('writes nothing when a file changed here and on the space — and takes the space’s with --force', async () => {
    platform.shop.pages['pages/home.ts'] = "export const homePage = { name: 'Theirs' };\n";
    platform.shop.pages['pages/about.ts'] = "export const aboutPage = { name: 'About, again' };\n";
    await write('src/space/pages/home.ts', "export const homePage = { name: 'Mine' };\n");

    await pull({});

    expect(process.exitCode).toBe(1);
    expect(await read('src/space/pages/home.ts')).toContain('Mine');
    expect(await read('src/space/pages/about.ts')).not.toContain('again');

    process.exitCode = undefined;
    await pull({ force: true });

    expect(process.exitCode).toBeUndefined();
    expect(await read('src/space/pages/home.ts')).toContain('Theirs');
    expect(await read('src/space/pages/about.ts')).toContain('again');
  });

  it('keeps a change here across pulls once it stood, as long as the space leaves the file be', async () => {
    await write('src/space/pages/home.ts', "export const homePage = { name: 'Mine' };\n");
    await pull({});
    platform.shop.pages['pages/about.ts'] = "export const aboutPage = { name: 'About, again' };\n";
    await pull({});

    expect(process.exitCode).toBeUndefined();
    expect(await read('src/space/pages/home.ts')).toContain('Mine');
    expect(await read('src/space/pages/about.ts')).toContain('again');
  });

  it('refuses a project no space made', async () => {
    await fs.rm(path.join(project, '.plitzi/space.json'));

    await pull({});

    expect(process.exitCode).toBe(1);
  });

  it('follows the version it was told: a pinned snapshot stays, `latest` and another environment move it', async () => {
    platform.shop.snapshots.production = {
      1: { description: 'Launch', pages: { 'index.ts': '// production r1\nexport const shop = {};\n' } }
    };
    const pinned = path.join(home, 'pinned');
    await create(pinned, {
      source: 'local',
      packageManager: 'npm',
      install: false,
      api: platform.api,
      from: 'shop',
      environment: 'production',
      revision: '1'
    });
    vi.spyOn(process, 'cwd').mockReturnValue(pinned);
    const at = (file: string) => fs.readFile(path.join(pinned, file), 'utf-8');

    expect(await at('src/space/index.ts')).toContain('production r1');
    expect((await readOrigin(pinned))?.version).toEqual({ environment: 'production', revision: 1 });

    platform.shop.snapshots.production[2] = {
      description: 'Fixes',
      pages: { 'index.ts': '// production r2\nexport const shop = {};\n' }
    };
    await pull({});
    expect(await at('src/space/index.ts')).toContain('production r1');

    await pull({ revision: 'latest' });
    expect(await at('src/space/index.ts')).toContain('production r2');
    expect((await readOrigin(pinned))?.version).toEqual({ environment: 'production' });

    await pull({ environment: 'main' });
    expect(await at('src/space/index.ts')).toContain('homePage');
    expect((await readOrigin(pinned))?.version).toEqual({ environment: 'main' });
  });

  it('refuses a revision of the draft, and a snapshot that is not there', async () => {
    await pull({ revision: '2' });
    expect(process.exitCode).toBe(1);

    process.exitCode = undefined;
    await pull({ environment: 'staging' });
    expect(process.exitCode).toBe(1);
  });
});
