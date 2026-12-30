import { readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isRecord } from '@plitzi/sdk-shared/helpers';

import { digestOf, readScaffoldRecord, writeScaffoldRecord } from './scaffoldRecord';
import { writeOrigin } from './spaceOrigin';
import { pinnedParts, upgrade, UPGRADE_PARTS } from './upgrade';
import { missingLines } from './upgradeFiles';
import { detectManagerVersion, machineryFiles, scaffold } from '../../scaffold';
import { CLI_VERSION } from '../../scaffold/project';
import { install, writeFiles } from '../shared/terminal';

import type { UpgradeOptions } from './upgrade';
import type { CreateAnswers } from '../../scaffold';

// The install is the package manager's, which a test has no network for: told apart by whether it was asked for.
vi.mock('../shared/terminal', async importOriginal => ({
  ...(await importOriginal<typeof import('../shared/terminal')>()),
  install: vi.fn(() => Promise.resolve(true))
}));

/** The version the CLI resolves `@plitzi/sdk-authoring` at, read as it reads it. */
const authoringVersion = (): string => {
  const manifest: unknown = JSON.parse(
    readFileSync(createRequire(import.meta.url).resolve('@plitzi/sdk-authoring/package.json'), 'utf-8')
  );

  return isRecord(manifest) && typeof manifest.version === 'string' ? manifest.version : '';
};

/** A list of the JSON answer, each entry read as an object. */
const recordsIn = (value: unknown): Record<string, unknown>[] => {
  const list: unknown[] = Array.isArray(value) ? value : [];

  return list.filter(isRecord);
};

const ANSWERS: CreateAnswers = {
  name: 'shop',
  mode: 'server',
  source: 'local',
  key: '',
  environment: 'main',
  packageManager: 'npm',
  managerVersion: '11.0.0'
};

describe('plitzi upgrade', () => {
  const cwd = process.cwd();
  let root = '';
  const file = (name: string) => path.join(root, name);
  const read = (name: string) => fs.readFile(file(name), 'utf-8');

  /** What it said, as `--json` says it — never installing, which a test has no network for. */
  const run = async (parts: string[], options: UpgradeOptions = {}): Promise<Record<string, unknown>> => {
    const said = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await upgrade(parts, { ...options, json: true, install: false });
    const printed: unknown = said.mock.calls.at(-1)?.[0];
    const parsed: unknown = JSON.parse(String(printed));
    said.mockRestore();

    return isRecord(parsed) ? parsed : {};
  };

  beforeEach(async () => {
    // Its real path: the CLI works on the project's, and on macOS the temporary folder is a link (`/var` → `/private/var`).
    root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-upgrade-')));
    // A project as `create` writes it today, without the skills — those are the installed packages' to say.
    await writeFiles(
      root,
      Object.fromEntries(Object.entries(scaffold(ANSWERS)).filter(([name]) => !name.startsWith('.claude/')))
    );
    process.chdir(root);
  });

  afterEach(async () => {
    process.chdir(cwd);
    vi.restoreAllMocks();
    await fs.rm(root, { recursive: true, force: true });
  });

  it('replaces what the CLI wrote and nobody changed, adds what is missing, and only shows what is the project’s', async () => {
    const ours = machineryFiles(ANSWERS);
    // Written by an older CLI, untouched since: its digest is the one recorded.
    await fs.writeFile(file('.plitzi/author.ts'), '// the author script of an older CLI\n');
    // The project's own: no record says the CLI wrote it so.
    await fs.writeFile(file('playwright.config.ts'), '// tuned by hand\n');
    await fs.rm(file('eslint.config.mjs'));
    await writeScaffoldRecord(root, '0.37.9', {
      files: { '.plitzi/author.ts': digestOf('// the author script of an older CLI\n') }
    });

    const shown = await run(['files']);
    const statuses = Object.fromEntries(
      recordsIn(shown.files).map((entry): [string, unknown] => [String(entry.file), entry.status])
    );
    expect(statuses).toMatchObject({
      '.plitzi/author.ts': 'updated',
      'playwright.config.ts': 'yours',
      'eslint.config.mjs': 'added',
      '.plitzi/tsconfig.base.json': 'current'
    });
    // Shown is not written.
    expect(await read('.plitzi/author.ts')).toBe('// the author script of an older CLI\n');

    await run(['files'], { write: true });

    expect(await read('.plitzi/author.ts')).toBe(ours['.plitzi/author.ts']);
    expect(await read('eslint.config.mjs')).toBe(ours['eslint.config.mjs']);
    expect(await read('playwright.config.ts')).toBe('// tuned by hand\n');
    const record = await readScaffoldRecord(root);
    expect(record?.cli).toBe(CLI_VERSION);
    expect(record?.files['.plitzi/author.ts']).toBe(digestOf(ours['.plitzi/author.ts']));
    expect(record?.files['playwright.config.ts']).toBeUndefined();

    await run(['files'], { write: true, take: ['playwright.config.ts'] });

    expect(await read('playwright.config.ts')).toBe(ours['playwright.config.ts']);
  });

  /**
   * The server an older CLI wrote into `main.ts` — three hundred lines that re-authored a saved space through
   * `tmp/space.json` — is today's `serveProject` call, and its author script hands the documents over IPC instead of
   * `--out`. Both are the CLI's: replaced whole, and nothing of the project's goes with them.
   */
  it('brings an older server and author script up to today’s, keeping every file of the project’s own', async () => {
    const ours = machineryFiles(ANSWERS);
    const olderMain = "const OFFLINE_DATA = path.join(PROJECT_ROOT, 'tmp/space.json');\n";
    const olderAuthor =
      "const out = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : undefined;\n";
    const ownOptions =
      "// SetByMain, as an older CLI typed it\nexport const serverOptions = { images: { domains: ['img.example.com'] } };\n";
    await fs.writeFile(file('src/main.ts'), olderMain);
    await fs.writeFile(file('.plitzi/author.ts'), olderAuthor);
    await fs.writeFile(file('src/config/serverOptions.ts'), ownOptions);
    const space = await read('src/space/index.ts');
    const actions = await read('src/actions/index.ts');
    await writeScaffoldRecord(root, '0.38.5', {
      files: { 'src/main.ts': digestOf(olderMain), '.plitzi/author.ts': digestOf(olderAuthor) }
    });

    await run(['files'], { write: true });

    expect(await read('src/main.ts')).toBe(ours['src/main.ts']);
    expect(await read('src/main.ts')).toContain('await serveProject({');
    expect(await read('.plitzi/author.ts')).toBe(ours['.plitzi/author.ts']);
    expect(await read('.plitzi/author.ts')).not.toContain('--out');
    expect(await read('src/config/serverOptions.ts')).toBe(ownOptions);
    expect(await read('src/space/index.ts')).toBe(space);
    expect(await read('src/actions/index.ts')).toBe(actions);
  });

  describe('a project that read .env in src/env.ts', () => {
    const olderEnv = "try {\n  process.loadEnvFile(new URL('../.env', import.meta.url));\n} catch {\n  // None.\n}\n";
    const olderMain =
      "import './env.ts';\n\nimport { serveProject } from '@plitzi/sdk-server/project';\n\nawait serveProject({ entry: import.meta.url, serverOptions: {} });\n";
    const olderScripts = {
      start: 'node src/main.ts',
      'start:dev': 'node --watch-path=./src/main.ts --watch-path=./src/config src/main.ts',
      'start:prod': 'node dist/main.js',
      author: 'node .plitzi/author.ts'
    };

    /** The project as the CLI before this one wrote it, and recorded writing it. */
    const writtenByOlderCli = async (): Promise<Record<string, string>> => {
      const manifest: unknown = JSON.parse(await read('package.json'));
      const scripts = isRecord(manifest) && isRecord(manifest.scripts) ? manifest.scripts : {};
      const older = { ...scripts, ...olderScripts };
      await fs.writeFile(
        file('package.json'),
        `${JSON.stringify({ ...(isRecord(manifest) ? manifest : {}), scripts: older }, null, 2)}\n`
      );
      await fs.writeFile(file('src/env.ts'), olderEnv);
      await fs.writeFile(file('src/main.ts'), olderMain);
      const record = await readScaffoldRecord(root);
      await writeScaffoldRecord(root, '0.38.9', {
        files: { ...record?.files, 'src/env.ts': digestOf(olderEnv), 'src/main.ts': digestOf(olderMain) },
        scripts: Object.fromEntries(
          Object.entries(older).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
        )
      });

      return Object.fromEntries(
        Object.entries(scripts).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      );
    };

    it('has Node read it instead: the scripts rewritten, main.ts without the import, and env.ts gone', async () => {
      const ours = await writtenByOlderCli();

      const shown = await run(['files', 'packages'], { write: true });

      expect(recordsIn(shown.files)).toContainEqual({ file: 'src/env.ts', status: 'removed' });
      await expect(fs.access(file('src/env.ts'))).rejects.toThrow();
      expect(await read('src/main.ts')).toBe(machineryFiles(ANSWERS)['src/main.ts']);
      expect(await read('src/main.ts')).not.toContain('env.ts');
      const written: unknown = JSON.parse(await read('package.json'));
      for (const name of Object.keys(olderScripts)) {
        expect(written).toHaveProperty(['scripts', name], ours[name]);
        expect(ours[name]).toMatch(/^plitzi-server /);
      }

      const record = await readScaffoldRecord(root);
      expect(record?.files).not.toHaveProperty(['src/env.ts']);
      expect(record?.scripts?.start).toBe(ours.start);
    });

    // Beside a main.ts of the project's own that still imports it, it is read: kept, unnamed, and its record with it.
    it('keeps it while a main.ts of the project’s own reads it, and removes it once main.ts is the CLI’s', async () => {
      await writtenByOlderCli();
      await fs.writeFile(file('src/main.ts'), `// mine\n${olderMain}`);

      const shown = await run(['files'], { write: true });

      expect(recordsIn(shown.files).map(entry => entry.file)).not.toContain('src/env.ts');
      expect(await read('src/env.ts')).toBe(olderEnv);
      expect((await readScaffoldRecord(root))?.files['src/env.ts']).toBe(digestOf(olderEnv));

      await run(['files'], { write: true, take: ['src/main.ts'] });

      await expect(fs.access(file('src/env.ts'))).rejects.toThrow();
    });

    it('leaves one the project changed, said, until --take names it', async () => {
      await writtenByOlderCli();
      await fs.writeFile(file('src/env.ts'), `${olderEnv}// mine\n`);

      const shown = await run(['files'], { write: true });

      expect(recordsIn(shown.files)).toContainEqual({ file: 'src/env.ts', status: 'retired' });
      expect(await read('src/env.ts')).toContain('// mine');

      await run(['files'], { write: true, take: ['src/env.ts'] });

      await expect(fs.access(file('src/env.ts'))).rejects.toThrow();
    });
  });

  /**
   * A `main.ts` of today reads the project's server options and actions, which a project made before them never had: an
   * upgrade writes them for it — once, and never over the project's own.
   */
  it('writes the project’s own files the machinery reads, only when the project has none', async () => {
    await fs.rm(file('src/config/serverOptions.ts'));
    await fs.writeFile(file('src/actions/index.ts'), '// mine\n');

    const shown = await run(['files']);
    const statuses = Object.fromEntries(
      recordsIn(shown.files).map((entry): [string, unknown] => [String(entry.file), entry.status])
    );
    expect(statuses['src/config/serverOptions.ts']).toBe('seeded');
    expect(statuses).not.toHaveProperty('src/actions/index.ts');

    await run(['files'], { write: true });

    expect(await read('src/config/serverOptions.ts')).toBe(scaffold(ANSWERS)['src/config/serverOptions.ts']);
    expect(await read('src/actions/index.ts')).toBe('// mine\n');
    expect(
      (await readScaffoldRecord(root))?.files['src/config/serverOptions.ts'],
      'recorded as the CLI’s'
    ).toBeUndefined();
  });

  /** Beside a `main.ts` the project kept as its own, nothing reads them: they are written with the CLI's `main.ts`. */
  it('writes them only beside the CLI’s own file that reads them', async () => {
    await fs.rm(file('src/config/serverOptions.ts'));
    // Still a project the CLI knows — it finds its plugins in `src/plugins` — with a server of its own.
    await fs.writeFile(file('src/main.ts'), `// my own server, with its plugins from './plugins/'\n`);

    const shown = await run(['files'], { write: true });
    const named = recordsIn(shown.files).map(entry => entry.file);

    expect(named).not.toContain('src/config/serverOptions.ts');
    await expect(fs.access(file('src/config/serverOptions.ts'))).rejects.toThrow();

    await run(['files'], { write: true, take: ['src/main.ts'] });

    expect(await read('src/config/serverOptions.ts')).toBe(scaffold(ANSWERS)['src/config/serverOptions.ts']);
  });

  /**
   * A project made from a space has the `src/main.ts` the space gave it — its runtime, its built plugins — which `plitzi
   * pull` writes as the CLI it runs does. Offering `create`'s in its place would be offering to drop them.
   */
  it('leaves a file the space gave to `plitzi space pull`, and says so', async () => {
    await fs.writeFile(file('src/main.ts'), '// the space’s server, with its runtime and plugins from ./plugins/\n');
    await writeOrigin(root, {
      format: 1,
      api: 'https://api.example.com',
      space: { id: 42, name: 'Shop', permanentUrl: 'shop' },
      source: 'local',
      version: { environment: 'main' },
      files: { 'src/main.ts': digestOf('// the space’s server, with its runtime and plugins from ./plugins/\n') },
      downloads: {},
      dependencies: {}
    });

    const shown = await run(['files'], { write: true, take: ['all'] });
    const statuses = Object.fromEntries(
      recordsIn(shown.files).map((entry): [string, unknown] => [String(entry.file), entry.status])
    );

    expect(statuses['src/main.ts']).toBe('space');
    expect(await read('src/main.ts')).toBe('// the space’s server, with its runtime and plugins from ./plugins/\n');
  });

  /**
   * A project written for Yarn and not installed yet has no lockfile to say so: what the CLI recorded writing it for
   * does, or every file quoting a command would be offered back as npm's — and replaced, being the CLI's untouched.
   */
  it('keeps the package manager the files were written for when no lockfile says one', async () => {
    // At the version this machine runs, which is what `.yarnrc.yml` is written for.
    const managerVersion = detectManagerVersion('yarn', root);
    const yarn: CreateAnswers = { ...ANSWERS, packageManager: 'yarn', ...(managerVersion ? { managerVersion } : {}) };
    const files = Object.fromEntries(Object.entries(scaffold(yarn)).filter(([name]) => !name.startsWith('.claude/')));
    await writeFiles(root, files);
    await writeScaffoldRecord(root, CLI_VERSION, {
      files: Object.fromEntries(Object.keys(machineryFiles(yarn)).map(name => [name, digestOf(files[name])])),
      packageManager: 'yarn'
    });

    const shown = await run(['files']);
    const changed = recordsIn(shown.files).filter(entry => entry.status !== 'current');

    expect(changed).toEqual([]);
  });

  it('never names the project’s own files — its space, pages and README', async () => {
    await fs.writeFile(file('src/space/index.ts'), '// mine\n');
    await fs.writeFile(file('README.md'), '# mine\n');

    const shown = await run(['files']);
    const named = recordsIn(shown.files).map(entry => entry.file);

    expect(named).not.toContain('src/space/index.ts');
    expect(named).not.toContain('README.md');
    expect(named).not.toContain('package.json');
  });

  it('merges package.json: what is missing added, @plitzi raised, a script of the project’s own left as it is', async () => {
    const manifest: unknown = JSON.parse(await read('package.json'));
    if (!isRecord(manifest) || !isRecord(manifest.scripts) || !isRecord(manifest.dependencies)) {
      throw new Error('the scaffold wrote no scripts');
    }

    const without = (entries: Record<string, unknown>, name: string) =>
      Object.fromEntries(Object.entries(entries).filter(([key]) => key !== name));
    const devDependencies = isRecord(manifest.devDependencies) ? without(manifest.devDependencies, '@plitzi/cli') : {};
    const scripts = { ...without(manifest.scripts, 'check'), lint: 'eslint src' };
    await fs.writeFile(
      file('package.json'),
      `${JSON.stringify(
        {
          ...manifest,
          scripts,
          dependencies: { ...manifest.dependencies, '@plitzi/plitzi-sdk': '^0.1.0', 'left-pad': '^1.3.0' },
          devDependencies
        },
        null,
        2
      )}\n`
    );

    const shown = await run(['packages'], { write: true });

    expect(shown.packages).toMatchObject({
      raised: [{ name: '@plitzi/plitzi-sdk', from: '^0.1.0', to: `^${CLI_VERSION}` }],
      added: [{ section: 'devDependencies', name: '@plitzi/cli' }],
      scripts: [{ name: 'check', command: 'plitzi page check' }],
      ownScripts: [{ name: 'lint', yours: 'eslint src' }],
      install: 'needed'
    });
    const written: unknown = JSON.parse(await read('package.json'));
    expect(written).toMatchObject({
      scripts: { lint: 'eslint src', check: 'plitzi page check' },
      dependencies: { '@plitzi/plitzi-sdk': `^${CLI_VERSION}`, 'left-pad': '^1.3.0' },
      devDependencies: { '@plitzi/cli': `^${CLI_VERSION}` }
    });
  });

  /**
   * Tarballs installed by hand (`npm install --no-save`): an install would put the registry's in their place, so the
   * package installed locally keeps its range, and the install is left to the author, with the command that would.
   */
  it('never replaces a @plitzi package installed locally: it is left, and so is the install', async () => {
    const manifest: unknown = JSON.parse(await read('package.json'));
    if (!isRecord(manifest) || !isRecord(manifest.dependencies)) {
      throw new Error('the scaffold wrote no dependencies');
    }

    const older = { '@plitzi/sdk-authoring': '^0.1.0', '@plitzi/sdk-server': '^0.1.0' };
    await fs.writeFile(
      file('package.json'),
      `${JSON.stringify({ ...manifest, dependencies: { ...manifest.dependencies, ...older } }, null, 2)}\n`
    );
    const tarball = 'file:../tgz/plitzi-sdk-authoring-0.1.0.tgz';
    await writeFiles(root, {
      'node_modules/@plitzi/sdk-authoring/package.json': '{ "name": "@plitzi/sdk-authoring", "version": "0.1.0" }',
      'node_modules/.package-lock.json': JSON.stringify({
        packages: { 'node_modules/@plitzi/sdk-authoring': { version: '0.1.0', resolved: tarball } }
      })
    });
    const said = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await upgrade(['packages'], { write: true });

    const text = said.mock.calls.flat().join('\n');
    expect(text).toContain(
      `! @plitzi/sdk-authoring is installed locally — installed from ${tarball}, not from the registry: left as it is`
    );
    expect(text).toContain(
      "not installed: an install now would put the registry's in place of what is installed locally"
    );
    expect(text).toContain("or run `npm install` to take the registry's");
    expect(install).not.toHaveBeenCalled();
    const written: unknown = JSON.parse(await read('package.json'));
    expect(written).toMatchObject({
      dependencies: { '@plitzi/sdk-authoring': '^0.1.0', '@plitzi/sdk-server': `^${CLI_VERSION}` }
    });

    const shown = await run(['packages']);
    expect(shown.packages).toMatchObject({
      raised: [],
      local: [{ name: '@plitzi/sdk-authoring', from: `installed from ${tarball}, not from the registry` }]
    });
  });

  it('installs, once package.json is written, when nothing is installed locally', async () => {
    const manifest: unknown = JSON.parse(await read('package.json'));
    if (!isRecord(manifest) || !isRecord(manifest.dependencies)) {
      throw new Error('the scaffold wrote no dependencies');
    }

    const dependencies = { ...manifest.dependencies, '@plitzi/sdk-server': '^0.1.0' };
    await fs.writeFile(file('package.json'), `${JSON.stringify({ ...manifest, dependencies }, null, 2)}\n`);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await upgrade(['packages'], { write: true });

    expect(install).toHaveBeenCalledWith('npm', root);
  });

  /**
   * A script the CLI wrote and nobody changed is the CLI's: it takes what the CLI writes today — `start:dev` watching
   * the files a project now has. One the project changed stays its own; and only the CLI's are recorded as such.
   */
  it('brings up the scripts the CLI wrote and nobody changed, and leaves a changed one to the project', async () => {
    const manifest: unknown = JSON.parse(await read('package.json'));
    if (!isRecord(manifest) || !isRecord(manifest.scripts)) {
      throw new Error('the scaffold wrote no scripts');
    }

    const older = {
      ...manifest.scripts,
      'start:dev': 'node --watch-path=./src/main.ts src/main.ts',
      lint: 'eslint src'
    };
    await fs.writeFile(file('package.json'), `${JSON.stringify({ ...manifest, scripts: older }, null, 2)}\n`);
    // An older CLI wrote `start:dev` as it is now; `lint` the project changed since.
    await writeScaffoldRecord(root, '0.38.4', {
      scripts: { ...(manifest.scripts as Record<string, string>), 'start:dev': older['start:dev'] }
    });

    const shown = await run(['packages'], { write: true });

    expect(shown.packages).toMatchObject({
      updatedScripts: [{ name: 'start:dev', from: older['start:dev'], to: manifest.scripts['start:dev'] }],
      ownScripts: [{ name: 'lint', yours: 'eslint src' }]
    });
    const written: unknown = JSON.parse(await read('package.json'));
    expect(written).toMatchObject({ scripts: { 'start:dev': manifest.scripts['start:dev'], lint: 'eslint src' } });
    const recorded = (await readScaffoldRecord(root))?.scripts;
    expect(recorded?.['start:dev']).toBe(manifest.scripts['start:dev']);
    expect(recorded, 'the project’s own script recorded as the CLI’s').not.toHaveProperty('lint');
  });

  // `start:dev` with a folder of the project's own was the project's for ever, Plitzi's flags in it included.
  it('takes Plitzi’s flags out of a script the project added a folder to, keeps the folder, and is done after', async () => {
    const manifest: unknown = JSON.parse(await read('package.json'));
    if (!isRecord(manifest) || !isRecord(manifest.scripts)) {
      throw new Error('the scaffold wrote no scripts');
    }

    const watched =
      'node --import @plitzi/sdk-server/env --watch-path=./src/main.ts --watch-path=./src/config --watch-path=./src/panels src/main.ts';
    const scripts = { ...manifest.scripts, 'start:dev': watched };
    await fs.writeFile(file('package.json'), `${JSON.stringify({ ...manifest, scripts }, null, 2)}\n`);

    const shown = await run(['packages'], { write: true });

    const to = 'plitzi-server dev --watch src/panels';
    expect(shown.packages).toMatchObject({ updatedScripts: [{ name: 'start:dev', from: watched, to }] });
    expect(JSON.parse(await read('package.json'))).toHaveProperty(['scripts', 'start:dev'], to);
    expect((await run(['packages'])).packages).toMatchObject({
      updatedScripts: [],
      ownScripts: [{ name: 'start:dev', yours: to }]
    });
  });

  /** `.plitzi/build.ts` was how a project built, and where one named the packages to leave out of the bundle. */
  describe('a project whose build ran .plitzi/build.ts', () => {
    const older = "import { bundleProject } from '@plitzi/sdk-server/bundle';\n\nawait bundleProject();\n";
    const builtByOlderCli = async (text = older): Promise<void> => {
      const manifest = JSON.parse(await read('package.json')) as { scripts: Record<string, string> };
      const scripts = { ...manifest.scripts, build: 'node .plitzi/build.ts' };
      await fs.writeFile(file('package.json'), `${JSON.stringify({ ...manifest, scripts }, null, 2)}\n`);
      await fs.writeFile(file('.plitzi/build.ts'), text);
      const record = await readScaffoldRecord(root);
      await writeScaffoldRecord(root, '0.40.30', {
        files: { ...record?.files, '.plitzi/build.ts': digestOf(older) },
        scripts
      });
    };
    const buildScript = async (): Promise<string> =>
      (JSON.parse(await read('package.json')) as { scripts: Record<string, string> }).scripts.build;

    it('takes the command, and the file goes with the script that ran it — never before it', async () => {
      await builtByOlderCli();

      await run(['files'], { write: true });
      expect(await read('.plitzi/build.ts')).toBe(older);

      expect(recordsIn((await run([])).files)).toContainEqual({ file: '.plitzi/build.ts', status: 'removed' });
      await run(['files', 'packages'], { write: true });
      expect(await buildScript()).toBe('plitzi-server build');
      await expect(fs.access(file('.plitzi/build.ts'))).rejects.toThrow();
    });

    it('keeps both when the project made the file its own, until --take names it', async () => {
      await builtByOlderCli(older.replace('()', "({ external: ['a-package'] })"));

      const shown = await run(['files', 'packages'], { write: true });
      expect(shown.packages).toMatchObject({ ownScripts: [{ name: 'build', yours: 'node .plitzi/build.ts' }] });
      expect(await buildScript()).toBe('node .plitzi/build.ts');
      expect(await read('.plitzi/build.ts')).toContain('a-package');

      await run(['files', 'packages'], { write: true, take: ['.plitzi/build.ts'] });
      expect(await buildScript()).toBe('plitzi-server build');
      await expect(fs.access(file('.plitzi/build.ts'))).rejects.toThrow();
    });
  });

  // Taking the CLI's AGENTS.md showed the project's own section as deleted, and nothing said NOTES.md was its place.
  it('moves the sections of the project’s own in AGENTS.md to NOTES.md when the CLI’s is taken', async () => {
    const ours = await read('AGENTS.md');
    const own = '## The shop, specifically\n\nPrices are kept in cents; never round them on the page.';
    await fs.writeFile(file('AGENTS.md'), `${ours.trimEnd()}\n\n${own}\n`);

    const shown = await run(['files']);
    const listed = (shown.files as { file: string; toNotes?: string[] }[]).find(entry => entry.file === 'AGENTS.md');

    expect(listed?.toNotes).toEqual(['## The shop, specifically']);

    await run(['files'], { write: true, take: ['AGENTS.md'] });

    expect(await read('AGENTS.md')).toBe(ours);
    expect(await read('NOTES.md')).toContain(own);

    // Taken again with the section already in the notes: it is not written twice.
    await fs.writeFile(file('AGENTS.md'), `${ours.trimEnd()}\n\n${own}\n`);
    await run(['files'], { write: true, take: ['AGENTS.md'] });

    expect((await read('NOTES.md')).split('## The shop, specifically')).toHaveLength(2);
  });

  // A 0.38 project's `start` ran without .env: the doctor said upgrade rewrites a script the CLI wrote, and upgrade, with
  // no record of an older CLI's scripts, called it the project's and left it.
  it('replaces a script of the project’s own with the CLI’s when it is taken', async () => {
    const manifest: unknown = JSON.parse(await read('package.json'));
    if (!isRecord(manifest) || !isRecord(manifest.scripts)) {
      throw new Error('the scaffold wrote no scripts');
    }

    const scripts = { ...manifest.scripts, start: 'node src/main.ts' };
    await fs.writeFile(file('package.json'), `${JSON.stringify({ ...manifest, scripts }, null, 2)}\n`);
    await writeScaffoldRecord(root, '0.38.4', { scripts: {} });

    expect((await run(['packages'])).packages).toMatchObject({
      ownScripts: [{ name: 'start', yours: 'node src/main.ts' }]
    });

    const taken = await run(['packages'], { write: true, take: ['script:start'] });

    expect(taken.packages).toMatchObject({
      updatedScripts: [{ name: 'start', from: 'node src/main.ts', to: manifest.scripts.start }],
      ownScripts: []
    });
    const written: unknown = JSON.parse(await read('package.json'));
    expect(written).toMatchObject({ scripts: { start: manifest.scripts.start } });
  });

  it('brings every Plitzi skill to the installed version, whole, and leaves the project’s own skills alone', async () => {
    const skill = (name: string, inside: string) => file(path.join('.claude/skills', name, inside));
    await fs.mkdir(path.dirname(skill('plitzi-authoring', 'reference/gone.md')), { recursive: true });
    await fs.writeFile(skill('plitzi-authoring', 'SKILL.md'), '---\nname: plitzi-authoring\nversion: 0.1.0\n---\nOld.');
    await fs.writeFile(skill('plitzi-authoring', 'reference/gone.md'), 'A reference the skill no longer has.');
    await fs.mkdir(path.dirname(skill('ours', 'SKILL.md')), { recursive: true });
    await fs.writeFile(skill('ours', 'SKILL.md'), 'The project’s own.');

    const shown = await run(['skills'], { write: true });

    expect(shown.skills).toEqual(
      expect.arrayContaining([{ name: 'plitzi-authoring', was: '0.1.0', now: authoringVersion() }])
    );
    const updated = await fs.readFile(skill('plitzi-authoring', 'SKILL.md'), 'utf-8');
    expect(updated).toContain(`version: ${authoringVersion()}`);
    await expect(fs.readFile(skill('plitzi-authoring', 'reference/gone.md'), 'utf-8')).rejects.toThrow();
    expect(await fs.readFile(skill('ours', 'SKILL.md'), 'utf-8')).toBe('The project’s own.');
    // One the project never had is what `create` writes today: added.
    await expect(fs.readFile(skill('plitzi-cli', 'SKILL.md'), 'utf-8')).resolves.toContain('name: plitzi-cli');
  });

  /** A build of the same version may change only a reference: `SKILL.md` alone said the skill was up to date. */
  it('brings a skill whose SKILL.md is current but a reference is not', async () => {
    await run(['skills'], { write: true });
    const reference = file('.claude/skills/plitzi-authoring/reference/plugins.md');
    const current = await fs.readFile(reference, 'utf-8');
    await fs.writeFile(reference, 'What an older build of this version said.');

    const shown = await run(['skills'], { write: true });

    expect(shown.skills).toEqual([expect.objectContaining({ name: 'plitzi-authoring' })]);
    expect(await fs.readFile(reference, 'utf-8')).toBe(current);
    expect((await run(['skills'])).skills).toEqual([]);
  });

  it('says which folder an import of one file of a package comes from now, and writes nothing', async () => {
    const installed = file('node_modules/@plitzi/sdk-shared');
    await fs.mkdir(path.join(installed, 'dist', 'helpers'), { recursive: true });
    await fs.writeFile(
      path.join(installed, 'package.json'),
      JSON.stringify({ name: '@plitzi/sdk-shared', exports: { '.': {}, './*': {} } })
    );
    await fs.writeFile(path.join(installed, 'dist', 'helpers', 'index.d.ts'), 'export {};\n');
    const source = [
      "import { isRecord } from '@plitzi/sdk-shared/helpers/isRecord';",
      "import { canonicalJson } from '@plitzi/sdk-shared/helpers';",
      "import { usePlitzi } from '@plitzi/plitzi-sdk';"
    ].join('\n');
    await fs.mkdir(file('src/plugins/Desk'), { recursive: true });
    await fs.writeFile(file('src/plugins/Desk/helpers.ts'), `${source}\n`);

    const shown = await run(['migrations'], { write: true });

    expect(shown.migrations).toEqual([
      expect.objectContaining({
        migration: 'folderImports',
        file: path.join('src', 'plugins', 'Desk', 'helpers.ts'),
        line: 1,
        since: '0.38.17',
        written: false
      })
    ]);
    expect(JSON.stringify(shown.migrations)).toContain('`@plitzi/sdk-shared/helpers`');
    expect(await read('src/plugins/Desk/helpers.ts')).toBe(`${source}\n`);
  });

  it('adds no .gitkeep to a folder that has files of its own', async () => {
    await fs.rm(file('src/functions/.gitkeep'), { force: true });
    await fs.writeFile(file('src/functions/index.ts'), 'export {};\n');

    await run(['files'], { write: true });
    await expect(fs.access(file('src/functions/.gitkeep'))).rejects.toThrow();

    // Empty again, it keeps the folder.
    await fs.rm(file('src/functions/index.ts'));
    await run(['files'], { write: true });
    expect(await read('src/functions/.gitkeep')).toBe('');
  });

  it('writes no file of a project laid out as an older CLI did, and says what moves it', async () => {
    await fs.rename(file('src/space/index.ts'), file('src/space.ts'));
    const main = await read('src/main.ts');
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await upgrade(['files'], { write: true });

    // No CLI of its own here: this version, fetched — never `@latest`, which may not be the one that said it.
    expect(String(said.mock.calls.at(0)?.[0])).toContain(`npx -y @plitzi/cli@${CLI_VERSION} doctor --fix`);
    expect(await read('src/main.ts')).toBe(main);
    expect(process.exitCode).toBe(1);

    // Its own CLI is this one: that, with nothing to download.
    await writeFiles(root, {
      'node_modules/@plitzi/cli/package.json': JSON.stringify({ name: '@plitzi/cli', version: CLI_VERSION })
    });
    await upgrade(['files'], {});

    // Each refusal is two lines, the problem and its next step: the second refusal's problem is the third.
    expect(String(said.mock.calls.at(2)?.[0])).toContain('Move it first — npx plitzi doctor --fix moves it');
    process.exitCode = undefined;
  });

  // A project's own .prettierignore was left without the folder `plitzi feedback` writes to, and its format check failed.
  it("adds the CLI's lines a list of the project's own lacks, keeping every line of its own, once", async () => {
    const ours = machineryFiles(ANSWERS)['.prettierignore'];
    await fs.writeFile(file('.prettierignore'), 'node_modules\nsrc/legacy-of-ours\n');

    const shown = await run(['files']);
    expect(recordsIn(shown.files).find(entry => entry.file === '.prettierignore')).toMatchObject({
      status: 'merged',
      diff: expect.stringContaining('+.plitzi/plitzi-reports') as unknown
    });
    expect(await read('.prettierignore')).toBe('node_modules\nsrc/legacy-of-ours\n');

    await run(['files'], { write: true });
    const merged = await read('.prettierignore');
    expect(merged.startsWith('node_modules\nsrc/legacy-of-ours\n')).toBe(true);
    expect(missingLines(merged, ours)).toEqual([]);

    // Its own still, and whole: nothing to add, and never replaced by the CLI's.
    const again = await run(['files'], { write: true });
    expect(recordsIn(again.files).find(entry => entry.file === '.prettierignore')).toMatchObject({ status: 'current' });
    expect(await read('.prettierignore')).toBe(merged);

    await run(['files'], { write: true, take: ['.prettierignore'] });
    expect(await read('.prettierignore')).toBe(ours);
  });

  // The same diffs of the project's own files on every run hid what did change.
  it("shows a file of the project's own beside the CLI's once, then in a line until the CLI's changes", async () => {
    await fs.writeFile(file('playwright.config.ts'), '// tuned by hand\n');
    const yours = (report: Record<string, unknown>) =>
      recordsIn(report.files).find(entry => entry.file === 'playwright.config.ts');

    const first = await run(['files'], { write: true });
    expect(yours(first)).toMatchObject({ status: 'yours', diff: expect.any(String) as unknown });
    expect(yours(first)).not.toHaveProperty('seen');

    expect(yours(await run(['files'], { write: true }))).toMatchObject({ status: 'yours', seen: true });
    const said = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await upgrade(['files'], { install: false });
    const text = String(said.mock.calls.at(-1)?.[0]);
    expect(text).toContain("= playwright.config.ts — yours; the CLI's is as it was shown at the last --write");
    expect(text).not.toContain('--- playwright.config.ts');

    // A CLI whose version is another shows it again.
    const record = await readScaffoldRecord(root);
    await writeScaffoldRecord(root, CLI_VERSION, { shown: { ...record?.shown, 'playwright.config.ts': 'another' } });
    expect(yours(await run(['files']))).not.toHaveProperty('seen');
  });

  it('refuses a part it does not know, naming the ones there are', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await upgrade(['skils'], {});

    expect(String(said.mock.calls.at(0)?.[0])).toContain('files, packages, skills, migrations');
    process.exitCode = undefined;
  });
});

// A run's plan asks for its skills brought up; upgrading them was refused for the open run that asked.
describe('what an upgrade under an open run would change', () => {
  it('is nothing the run is pinned to for the skills alone, and the rest for the others', () => {
    expect(pinnedParts(new Set(['skills']))).toEqual([]);
    expect(pinnedParts(new Set(['skills', 'packages']))).toEqual(['packages']);
    expect(pinnedParts(new Set(UPGRADE_PARTS))).toEqual(['files', 'packages', 'migrations']);
  });
});
