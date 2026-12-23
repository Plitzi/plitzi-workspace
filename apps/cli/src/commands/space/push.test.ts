import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { writeConnection } from '../../account/connection';
import { fakePlatform } from '../../tests/fakePlatform';
import { readOrigin, writeOrigin } from '../project/spaceOrigin';

import type { FakePlatform } from '../../tests/fakePlatform';
import type { Check } from '../shared/askChecks';

/**
 * `plitzi space push`: a project put back on its space as the draft — the way back of `plitzi space pull` — never over what the
 * builder did since unseen, and only the parts asked for.
 */

const askChecks = vi.fn<(question: string, options: readonly Check<unknown>[]) => Promise<unknown[] | undefined>>();

vi.mock('../shared/askChecks', () => ({ askChecks }));

const { default: create } = await import('../project/create');
const { push } = await import('./push');

let platform: FakePlatform;
let home: string;
let project: string;

/** A page, as authoring code a project runs without installing anything: the declaration as a literal. */
const space = (title: string): string =>
  `export const shop = { name: 'Shop', permanentUrl: 'shop', pages: [{ name: '${title}', slug: '', isDefault: true, body: [] }] };\n`;

/** The space's index as a person edits it: the page changed, the name the project imports it by kept. */
const edited = (title: string): string => `${space(title)}export { shop as space };\n`;

const read = (file: string): Promise<string> => fs.readFile(path.join(project, file), 'utf-8');

const write = async (file: string, text: string): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(project, file)), { recursive: true });
  await fs.writeFile(path.join(project, file), text);
};

/** Runs `run` as if a person were at the terminal: vitest's streams are not TTYs. */
const atTerminal = async (run: () => Promise<void>): Promise<void> => {
  const stdin = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
  const stdout = Object.getOwnPropertyDescriptor(process.stdout, 'isTTY');
  Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });
  Object.defineProperty(process.stdout, 'isTTY', { value: true, configurable: true });
  try {
    await run();
  } finally {
    const restore = (stream: NodeJS.ReadStream | NodeJS.WriteStream, descriptor?: PropertyDescriptor) => {
      if (descriptor) {
        Object.defineProperty(stream, 'isTTY', descriptor);
      } else {
        Reflect.deleteProperty(stream, 'isTTY');
      }
    };
    restore(process.stdin, stdin);
    restore(process.stdout, stdout);
  }
};

beforeEach(async () => {
  home = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-push-'));
  process.env.XDG_CONFIG_HOME = path.join(home, 'config');
  platform = await fakePlatform();
  platform.valid.add('live');
  platform.shop.pages = { 'index.ts': space('Home') };
  platform.functions = { files: { 'index.ts': 'export default {};\n' }, version: 'v1' };
  await writeConnection({
    api: platform.api,
    grant: { clientId: 'c', accessToken: 'live' },
    space: { id: 3, name: 'Shop', permanentUrl: 'shop' }
  });
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  process.exitCode = undefined;
  askChecks.mockReset();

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

describe('plitzi space push', () => {
  it('puts the space back as the draft it came from, and remembers the draft it made', async () => {
    expect((await readOrigin(project))?.draft).toBe('draft-1');
    await write('src/space/index.ts', edited('Welcome'));

    await push(['space'], {});

    expect(process.exitCode).toBeUndefined();
    expect(platform.shop.imports).toHaveLength(1);
    const [sent] = platform.shop.imports;
    expect(sent).toMatchObject({ format: 1, base: 'draft-1', force: false, actions: [] });
    expect('connectors' in sent).toBe(false);
    expect(JSON.stringify(sent.documents.schema)).toContain('Welcome');
    expect((await readOrigin(project))?.draft).toBe('draft-2');

    // The project's files are the space now, as the project has them: a dry run after the push said "→ space" again.
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
    await push([], { dryRun: true });
    expect(said.join('\n')).not.toContain('→ space');
  });

  /**
   * `create --from` wrote the space's CDN addresses as the project's paths, which Plitzi does not serve: they go back as
   * the addresses they were — and what would not reach Plitzi at all is said before anything is sent.
   */
  it('sends the space’s files back as their CDN addresses, and says what Plitzi would not have', async () => {
    const world = `${platform.api}/files/shop/assets/prices.json`;
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
    await write(
      'src/space/index.ts',
      "export const shop = { name: 'Shop', permanentUrl: 'shop', pages: [{ name: 'Home', slug: '', isDefault: true, body: [" +
        "{ type: 'apiContainer', id: 'world', attributes: { query: '/assets/prices.json' } }," +
        "{ type: 'apiContainer', id: 'stock', runtime: 'server', attributes: { query: '/data/stock.json' } }," +
        "{ type: 'image', id: 'logo', attributes: { src: '/logo.png' } }" +
        '] }] };\nexport { shop as space };\n'
    );
    await write('public/logo.png', 'png');

    await push(['space'], {});

    const sent = JSON.stringify(platform.shop.imports.at(-1));
    expect(sent).toContain(`"query":"${world}"`);
    expect(sent).not.toContain('"query":"/assets/prices.json"');
    expect(said.join('\n')).toContain('stock reads /data/stock.json');
    expect(said.join('\n')).toContain('public/logo.png');
  });

  it('refuses what `npm run author` refuses: a browser provider reading src/data/, which is never served', async () => {
    const said: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((line: unknown) => said.push(String(line)));
    const imports = platform.shop.imports.length;
    await write('src/data/stock.json', '[]');
    await write(
      'src/space/index.ts',
      "export const shop = { name: 'Shop', permanentUrl: 'shop', pages: [{ name: 'Home', slug: '', isDefault: true, body: [" +
        "{ type: 'apiContainer', id: 'stock', attributes: { query: '/data/stock.json' } }" +
        '] }] };\nexport { shop as space };\n'
    );

    await push(['space'], {});

    expect(process.exitCode).toBe(1);
    expect(platform.shop.imports).toHaveLength(imports);
    expect(said.join('\n')).toContain('server-data-in-browser');
  });

  it('sends src/data/ as the space’s data, refused when the space’s moved on, and taken with --force', async () => {
    await write('src/data/products.json', `{"map":"/assets/prices.json"}`);
    await write('src/data/shop/stock.json', '[]');

    await push(['data'], {});

    expect(process.exitCode).toBeUndefined();
    expect(platform.data.files).toEqual({
      'products.json': `{"map":"${platform.api}/files/shop/assets/prices.json"}`,
      'shop/stock.json': '[]'
    });
    expect((await readOrigin(project))?.data).toBe(platform.data.version);

    platform.data = { files: {}, version: 'd9' };
    await write('src/data/shop/stock.json', '[1]');
    await push(['data'], {});

    expect(process.exitCode).toBe(1);
    expect(platform.data.files).toEqual({});

    process.exitCode = undefined;
    await push(['data'], { force: true });

    expect(platform.data.files).toMatchObject({ 'shop/stock.json': '[1]' });
  });

  // A project from before the space had any: with no copy to name, its push took the place of what somebody wrote since.
  it('refuses data the project never had, saying to pull it', async () => {
    const said: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((line: unknown) => said.push(String(line)));
    const origin = await readOrigin(project);
    await write('.plitzi/space.json', JSON.stringify({ ...origin, data: undefined }));
    platform.data = { files: { 'theirs.json': '[]' }, version: 'd4' };
    await write('src/data/mine.json', '[]');

    await push(['data'], {});

    expect(process.exitCode).toBe(1);
    expect(platform.data.files).toEqual({ 'theirs.json': '[]' });
    expect(said.join('\n')).toContain('already has data, which this project never had');
  });

  it('sends SPACE.md and the space’s own skills, never the project’s notes nor the CLI’s skills', async () => {
    const skill = '---\nname: space-tone\ndescription: "Use it for any text."\n---\n\nShort sentences.\n';
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
    await write('SPACE.md', 'Call them guests.\n');
    await write('NOTES.md', 'The staging password is on the wall.\n');
    await write('.claude/skills/space-tone/SKILL.md', skill);
    await write('.claude/skills/plitzi-cli/SKILL.md', 'the CLI’s');

    await push(['instructions'], {});

    expect(process.exitCode).toBeUndefined();
    expect(platform.instructions.files).toEqual({
      'AGENTS.md': 'Call them guests.\n',
      'skills/tone/SKILL.md': skill.replace('space-tone', 'tone')
    });
    expect((await readOrigin(project))?.instructions).toBe('i1');
    // No version holds them: nothing says to publish.
    expect(said.join('\n')).toContain('instructions for agents are the project’s now');
    expect(said.join('\n')).not.toContain('Publish it');

    // Written in the builder since: refused, and theirs is still there.
    platform.instructions = { files: { 'AGENTS.md': 'Call them friends.' }, version: 'i9' };
    await write('SPACE.md', 'Call them visitors.\n');
    await push(['instructions'], {});

    expect(process.exitCode).toBe(1);
    expect(platform.instructions.files).toEqual({ 'AGENTS.md': 'Call them friends.' });

    process.exitCode = undefined;
    await push(['instructions'], { force: true });
    expect(platform.instructions.files).toMatchObject({ 'AGENTS.md': 'Call them visitors.\n' });
  });

  it('says what the space would not take at the file it is in here', async () => {
    const said: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((line: unknown) => said.push(String(line)));
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
    await write('.claude/skills/space-tone/SKILL.md', '---\nname: space-tone\n---\n\nNow: !`rm -rf .`\n');

    await push(['instructions'], {});

    expect(process.exitCode).toBe(1);
    expect(said.join('\n')).toContain('.claude/skills/space-tone/SKILL.md needs a description');
    expect(said.join('\n')).toContain('.claude/skills/space-tone/SKILL.md has a command an agent runs');
    expect(platform.instructions.files).toEqual({});
  });

  it('puts public/assets/ on the space’s CDN at the same paths, and the space names them there', async () => {
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
    await write('public/assets/img/logo.png', 'png');
    await write('public/assets/notes.txt', 'text');
    await write(
      'src/space/index.ts',
      "export const shop = { name: 'Shop', permanentUrl: 'shop', pages: [{ name: 'Home', slug: '', isDefault: true, body: [" +
        "{ type: 'image', id: 'logo', attributes: { src: '/assets/img/logo.png' } }" +
        '] }] };\nexport { shop as space };\n'
    );

    await push(['files', 'space'], {});

    expect(process.exitCode).toBeUndefined();
    expect(platform.assets).toEqual({ 'img/logo.png': { contentType: 'image/png', bytes: 3 } });
    expect(said.join('\n')).toContain('Not sent');
    expect(said.join('\n')).toContain('public/assets/notes.txt');
    expect(JSON.stringify(platform.shop.imports.at(-1))).toContain(
      '"src":"https://cdn.example.com/shop/assets/img/logo.png"'
    );
    // Remembered as taken from the CDN: the next push names it there too, and sends it again only once it changes.
    expect((await readOrigin(project))?.downloads).toMatchObject({
      'public/assets/img/logo.png': 'https://cdn.example.com/shop/assets/img/logo.png'
    });
  });

  it('says a file of public/assets/ the space names is not on its CDN when the files part stays behind', async () => {
    const said: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
    await write('public/assets/img/logo.png', 'png');
    await write('src/data/stock.json', '[]');
    await write(
      'src/space/index.ts',
      "export const shop = { name: 'Shop', permanentUrl: 'shop', pages: [{ name: 'Home', slug: '', isDefault: true, body: [" +
        "{ type: 'image', id: 'logo', attributes: { src: '/assets/img/logo.png' } }," +
        "{ type: 'apiContainer', id: 'stock', runtime: 'server', attributes: { query: '/data/stock.json' } }" +
        '] }] };\nexport { shop as space };\n'
    );

    await push(['space'], {});

    expect(said.join('\n')).toContain('plitzi space push files space');
    // src/data/ holds what it reads: nothing to say of it.
    expect(said.join('\n')).not.toContain('stock reads');
  });

  it('refuses a draft edited since the project had it, and replaces it with --force', async () => {
    platform.shop.draft = 'draft-from-the-builder';

    await push(['space'], {});

    expect(process.exitCode).toBe(1);
    expect(platform.shop.imports).toHaveLength(0);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('changed since this project last had it');

    process.exitCode = undefined;
    await push(['space'], { force: true });

    expect(process.exitCode).toBeUndefined();
    expect(platform.shop.imports).toMatchObject([{ base: 'draft-1', force: true }]);
  });

  it('sends only what changed when nobody is there to choose — and in the order that names come before their names', async () => {
    await write('src/functions/index.ts', 'export default { feed: {} };\n');

    await push([], {});

    expect(process.exitCode).toBeUndefined();
    expect(platform.functions.version).toBe('v2');
    expect(platform.shop.imports).toHaveLength(0);

    await write('src/space/index.ts', edited('Welcome'));
    await push([], {});

    expect(platform.functions.version).toBe('v2');
    expect(platform.shop.imports).toHaveLength(1);
  });

  // The functions went up first, and only then the space was refused, saying that nothing had been pushed.
  it('sends nothing at all when the space does not author or load, saying it in lines a person reads', async () => {
    const said: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((line: unknown) => said.push(String(line)));
    await write('src/functions/index.ts', 'export default { feed: {} };\n');
    await write('src/space/index.ts', "export const space = { name: 'Shop', permanentUrl: 'shop', pages: [ };\n");

    await push([], {});

    expect(process.exitCode).toBe(1);
    expect(platform.functions.version).toBe('v1');
    expect(platform.shop.imports).toHaveLength(0);
    expect(said.join('\n')).toContain('nothing was pushed');
    expect(said.join('\n').length).toBeLessThan(2000);
  });

  it.each([
    ['src/actions/index.ts', 'export const actions = [ };\n', 'src/actions/index.ts'],
    ['src/connectors/shop.json', '{ "id": ', 'shop.json']
  ])('sends nothing at all when %s cannot be read, naming it', async (file, text, named) => {
    const said: string[] = [];
    vi.spyOn(console, 'error').mockImplementation((line: unknown) => said.push(String(line)));
    await write('src/functions/index.ts', 'export default { feed: {} };\n');
    await write('src/space/index.ts', edited('Welcome'));
    await write(file, text);

    await push([], {});

    expect(process.exitCode).toBe(1);
    expect(platform.functions.version).toBe('v1');
    expect(said.join('\n')).toContain('Nothing was pushed');
    expect(said.join('\n')).toContain(named);
  });

  it('asks at a terminal, with what changed ticked, and sends what is ticked', async () => {
    await write('src/functions/index.ts', 'export default { feed: {} };\n');
    askChecks.mockImplementation((_question, options) =>
      Promise.resolve(options.filter(option => option.label.startsWith('space')).map(({ value }) => value))
    );

    await atTerminal(() => push([], {}));

    const [question, options] = askChecks.mock.calls[0];
    expect(question).toContain('Shop');
    expect(options.map(({ label, checked }) => [label.split(' ')[0], checked])).toEqual([
      ['space', false],
      // What it took from the space's CDN, unchanged.
      ['files', false],
      ['functions', true]
    ]);
    expect(platform.shop.imports).toHaveLength(1);
    expect(platform.functions.version).toBe('v1');
  });

  it('sends nothing when the list is given up', async () => {
    askChecks.mockResolvedValue(undefined);

    await atTerminal(() => push([], {}));

    expect(platform.shop.imports).toHaveLength(0);
    expect(process.exitCode).toBeUndefined();
  });

  it('records only what it sent: a change the builder made elsewhere is still the next pull’s', async () => {
    const before = (await readOrigin(project))?.files['src/functions/index.ts'];
    platform.functions = { files: { 'index.ts': 'export default { theirs: {} };\n' }, version: 'v2' };
    await write('src/space/index.ts', edited('Welcome'));

    await push(['space'], {});

    expect((await readOrigin(project))?.files['src/functions/index.ts']).toBe(before);
  });

  it('names what it cannot send, before sending anything', async () => {
    await push(['pages'], {});

    expect(process.exitCode).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain(
      'plitzi space push sends space, functions, data, runtime, plugins, files, instructions — not pages'
    );

    process.exitCode = undefined;
    await push(['runtime'], {});

    expect(process.exitCode).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('This project has no runtime to push');
    expect(platform.shop.imports).toHaveLength(0);
  });

  it('writes only the draft: a project following a published environment follows the draft first', async () => {
    const origin = await readOrigin(project);
    if (!origin) {
      throw new Error('create --from records where the project came from');
    }

    await writeOrigin(project, { ...origin, version: { environment: 'production', revision: 2 } });

    await push(['space'], {});

    expect(process.exitCode).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('plitzi space pull --environment main');
  });

  it('writes the branch a project follows its design, and nothing else of it', async () => {
    const origin = await readOrigin(project);
    if (!origin) {
      throw new Error('create --from records where the project came from');
    }

    await writeOrigin(project, { ...origin, version: { environment: 'main', branch: 'spring-menu' } });
    await write('src/space/index.ts', edited('Spring menu'));

    await push(['space'], {});

    expect(process.exitCode).toBeUndefined();
    expect(platform.shop.imports).toMatchObject([{ branch: 'spring-menu', base: 'draft-1' }]);
    expect((await readOrigin(project))?.version).toEqual({ environment: 'main', branch: 'spring-menu' });

    await write('functions/index.ts', 'export default { tasks: {} };\n');
    await push(['functions'], {});

    expect(process.exitCode).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('carries the design alone');
    expect(platform.shop.imports).toHaveLength(1);
  });

  // A branch said as an environment in the project's origin is refused, with what to write: never read as one.
  it('refuses an origin that says its branch as an environment, saying what to write', async () => {
    const origin = await readOrigin(project);
    if (!origin) {
      throw new Error('create --from records where the project came from');
    }

    await writeOrigin(project, { ...origin, version: { environment: 'branch:spring-menu' } });

    await expect(readOrigin(project)).rejects.toThrow('"version": { "environment": "main", "branch": "spring-menu" }');
  });

  // A dry run of a project made with create --from opened the browser to choose a space: the project says its own.
  it('pushes to the space the project came from, and to no other — never the one the CLI works in', async () => {
    const origin = await readOrigin(project);
    if (!origin) {
      throw new Error('create --from records where the project came from');
    }

    await writeOrigin(project, { ...origin, space: { id: 8, name: 'Another', permanentUrl: 'another' } });

    await push(['space'], {});

    expect(process.exitCode).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('No space you can reach is Another');
    expect(platform.shop.imports).toHaveLength(0);
  });

  it('puts a project that never had the space on it only while the space holds nobody’s work — then pull follows it', async () => {
    await fs.rm(path.join(project, '.plitzi', 'space.json'));

    await push(['space'], {});

    expect(process.exitCode).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join('\n')).toContain('plitzi create --from shop');

    process.exitCode = undefined;
    platform.shop.worked = false;
    await push(['space'], {});

    expect(process.exitCode).toBeUndefined();
    expect(platform.shop.imports).toMatchObject([{ base: null, force: false }]);
    expect(await readOrigin(project)).toMatchObject({
      space: { id: 3 },
      draft: 'draft-2',
      version: { environment: 'main' }
    });
    expect(await read('src/space/index.ts')).toContain('Home');
  });
});
