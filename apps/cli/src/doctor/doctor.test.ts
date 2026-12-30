import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { CLIENT_UPGRADE } from '@plitzi/sdk-shared/clients';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import { doctor } from '.';
import { nodeFindings } from './packages';
import {
  codes,
  examine,
  findingOf,
  home,
  install,
  installed,
  manifest,
  project,
  read,
  run,
  said,
  doctorProjectEachTest,
  write
} from './tests/doctorProject';
import { configDir } from '../account/connection';
import create from '../commands/project/create';
import { digestOf, readScaffoldRecord, writeScaffoldRecord } from '../commands/project/scaffoldRecord';
import { CLI_VERSION, NODE_ENGINES } from '../scaffold/project';

// The doctor says which browser opens pages by starting one; these tests examine projects, not the machine's browsers.
vi.mock('../commands/browser/browser', () => ({
  browserInUse: () => Promise.resolve({ said: 'Chromium, downloaded by plitzi browser install' })
}));

/**
 * `plitzi doctor` on a project `plitzi create` wrote, then changed the ways a developer changes one: each change that
 * stops it from installing, starting, building or pushing is found, where it is, with what fixes it — and a
 * project as it was written is found healthy.
 */

doctorProjectEachTest();

// Each run is the whole doctor on a project on disk, some of them twice: far over the default 5 s on a machine running
// every package's tests at once.
describe('plitzi doctor', { timeout: 30_000 }, () => {
  it('finds a project as plitzi create wrote it healthy', async () => {
    const report = await run({ strict: true });

    expect(codes(report)).toEqual([]);
    expect(report.ok).toBe(true);
    expect(process.exitCode).toBeUndefined();
    expect(report.areas.every(area => area.status === 'ok')).toBe(true);
  });

  // A project made by an older CLI still said `>=22.18`: nothing told it, and it let Node 22 install it.
  it('raises engines an older CLI wrote to the range, with --fix', async () => {
    await write(
      'package.json',
      `${JSON.stringify({ ...(await manifest()), engines: { node: '>=22.18' } }, null, 2)}\n`
    );

    expect(codes(await run())).toContain('engines-behind');
    await run({ fix: true });
    expect((await manifest()).engines).toEqual(NODE_ENGINES);
    expect(codes(await run())).not.toContain('engines-behind');
  });

  it('says what Node would refuse to run, which the typecheck lets through', async () => {
    const main = await read('src/main.ts');
    await write('src/main.ts', main.replace("'./config/serverOptions.ts'", "'./config/serverOptions'"));
    await write('src/space/stock.ts', "import stock from '../data/stock.json';\nexport default stock;\n");
    await write('src/data/stock.json', '[]');
    await write('src/space/index.ts', `import './stock.ts';\nimport 'left-pad';\n${await read('src/space/index.ts')}`);

    const report = await run();

    expect(findingOf(report, 'import-unresolved')).toMatchObject({
      file: 'src/main.ts',
      fix: 'Import "./config/serverOptions.ts".'
    });
    expect(findingOf(report, 'json-without-attribute')).toMatchObject({ file: 'src/space/stock.ts' });
    expect(findingOf(report, 'undeclared-dependency')).toMatchObject({ file: 'src/space/index.ts' });
    expect(report.ok).toBe(false);
    expect(process.exitCode).toBe(1);
  });

  /** What an upgrade of a package takes away: a path its `exports` no longer names — a file of a folder, since 0.38.17. */
  it('says an import of a path the installed package does not export, and how a @plitzi one is written', async () => {
    await write(
      'src/space/index.ts',
      `import { MIN_SIGNING_SECRET_LENGTH } from '@plitzi/sdk-server/actions/constants';\nvoid MIN_SIGNING_SECRET_LENGTH;\n${await read('src/space/index.ts')}`
    );

    const report = await run();

    expect(findingOf(report, 'import-not-exported')).toMatchObject({
      severity: 'error',
      file: 'src/space/index.ts',
      message: expect.stringContaining('@plitzi/sdk-server/actions/constants') as unknown,
      fix: expect.stringContaining('plitzi upgrade migrations --write') as unknown
    });
    expect(report.findings.filter(finding => finding.code === 'import-not-exported')).toHaveLength(1);
  });

  it('says what an entry the server loads by name does not export', async () => {
    await write('src/runtime/index.ts', 'export const start = () => ({});\n');

    const report = await run();

    expect(findingOf(report, 'export-missing')).toMatchObject({ file: 'src/runtime/index.ts' });
  });

  it('says a space authored in the browser that imports what reads the disk, and not one with a server', async () => {
    const pagesIn =
      "import { pagesIn } from '@plitzi/sdk-authoring/node';\n\nexport const pages = await pagesIn(new URL('./pages/', import.meta.url));\n";
    await write('src/space/pages.ts', pagesIn);

    expect(findingOf(await run(), 'node-in-browser')).toBeUndefined();

    await create(path.join(home, 'web'), { mode: 'client', source: 'local', packageManager: 'npm', install: false });
    examine(path.join(home, 'web'));
    await install();
    await write('src/space/pages.ts', pagesIn);

    expect(findingOf(await run(), 'node-in-browser')).toMatchObject({ file: 'src/space/pages.ts', severity: 'error' });
  });

  // The space of a project with no server is imported by path alone: nothing else led to it, and it was found healthy.
  it('follows what the space imports in a project with no server, one of the bundle’s own as a file', async () => {
    await create(path.join(home, 'shop'), {
      mode: 'client',
      source: 'local',
      template: 'catalog',
      packageManager: 'npm',
      install: false
    });
    examine(path.join(home, 'shop'));
    await install();
    await write('src/space/logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>');
    const space = await read('src/space/index.ts');
    await write('src/space/index.ts', `import './logo.svg?raw';\n${space}`);

    expect(codes(await run())).toEqual([]);

    await write('src/space/index.ts', `import './gone.svg?raw';\n${space}`);
    await fs.rm(path.join(project, 'src/space/pages/standalone.ts'));
    const missing = (await run()).findings.filter(({ code }) => code === 'import-unresolved');

    expect(missing.map(({ message }) => /imports (\S+),/.exec(message)?.[1]).sort()).toEqual([
      './gone.svg?raw',
      './pages/standalone.ts'
    ]);
  });

  it('holds each plugin to its folder: an entry, a declaration of the same type, one folder a type', async () => {
    await write('src/plugins/StatCard/declaration.ts', "export default { type: 'statsCard' };\n");
    await write('src/plugins/Legend/declaration.ts', "export default { type: 'legend' };\n");
    await write('src/plugins/Chart/index.ts', "import Bar from './Bar';\nexport default Bar;\n");

    const report = await run();

    expect(findingOf(report, 'plugin-type-mismatch')).toMatchObject({ file: 'src/plugins/StatCard/declaration.ts' });
    expect(findingOf(report, 'plugin-entry-missing')).toMatchObject({ area: 'layout', file: 'src/plugins/Legend/' });
    expect(findingOf(report, 'plugin-does-not-build')?.message).toContain('./Bar');
  });

  it('asks every plugin for its panel in the builder, and for the entry to pass it', async () => {
    await write('src/plugins/Gauge/declaration.ts', "export default { type: 'gauge' };\n");
    await write('src/plugins/Gauge/index.ts', 'export default () => null;\n');
    await write('src/plugins/Dial/declaration.ts', "export default { type: 'dial' };\n");
    await write('src/plugins/Dial/Settings.tsx', 'export default () => null;\n');
    await write('src/plugins/Dial/index.ts', 'export default () => null;\n');

    const panels = (await run()).findings.filter(finding => finding.code === 'plugin-settings-missing');

    expect(panels).toEqual([
      expect.objectContaining({ severity: 'warning', file: 'src/plugins/Dial/Settings.tsx' }),
      expect.objectContaining({ severity: 'warning', file: 'src/plugins/Gauge/index.ts' })
    ]);
  });

  /**
   * What the server and `npm run author` refuse to start with, and what works and should not stay — said as they say
   * it (`checkProjectLayout`), with the rest of the project still checked; `--fix` makes each fix with one reading.
   */
  it('says what is out of place, each with its fix, and --fix makes the ones that have one reading', async () => {
    await write('src/plugin/Chart/index.ts', 'export default () => null;\n');
    await write('src/plugin/Chart/declaration.ts', "export default { type: 'chart' };\n");
    await write('src/plugins/Badge/index.js', 'export default () => null;\n');
    await write('src/plugins/Badge/declaration.ts', "export default { type: 'badge' };\n");
    await write('src/plugins/story-editor/index.ts', 'export default () => null;\n');
    await write('src/data/notes.txt', 'a note\n');
    await fs.rename(path.join(project, '.env'), path.join(project, 'src/.env'));
    await fs.rm(path.join(project, '.env.example'));

    const report = await run();

    expect(
      report.findings
        .filter(finding => finding.area === 'layout')
        .map(({ severity, code, file, repair }) => ({ severity, code, file, repair }))
    ).toEqual([
      {
        severity: 'error',
        code: 'entry-not-typescript',
        file: 'src/plugins/Badge/index.js',
        repair:
          'moves src/plugins/Badge/index.js → src/plugins/Badge/index.ts — every import and package script naming it follows'
      },
      { severity: 'error', code: 'plugin-name-invalid', file: 'src/plugins/story-editor/', repair: undefined },
      {
        severity: 'error',
        code: 'folder-misplaced',
        file: 'src/plugin/',
        repair: 'moves src/plugin/ → src/plugins/ — every import and package script naming it follows'
      },
      {
        severity: 'error',
        code: 'env-in-src',
        file: 'src/.env',
        repair: 'moves src/.env → .env'
      },
      { severity: 'warning', code: 'env-example-missing', file: '.env.example', repair: undefined },
      { severity: 'warning', code: 'data-not-json', file: 'src/data/notes.txt', repair: undefined }
    ]);
    // One problem among the rest: the other areas are still read.
    expect(report.areas.find(area => area.area === 'plugins')?.status).not.toBe('skipped');
    expect(findingOf(report, 'plugin-name-invalid')?.fix).toContain(
      'git mv src/plugins/story-editor src/plugins/StoryEditor'
    );
    expect(report.recommendations).toContainEqual({ command: 'plitzi doctor --fix', fixes: 3 });

    const fixed = await run({ fix: true });

    expect(fixed.repaired.repairs).toEqual([
      'moves src/plugins/Badge/index.js → src/plugins/Badge/index.ts — every import and package script naming it follows',
      'moves src/plugin/ → src/plugins/ — every import and package script naming it follows',
      'moves src/.env → .env',
      // Read again once `.env` is at the root: its example has one reading now.
      'writes .env.example'
    ]);
    expect(await read('src/plugins/Chart/index.ts')).toBe('export default () => null;\n');
    await expect(fs.access(path.join(project, 'src/plugin'))).rejects.toThrow();
    expect(await read('src/plugins/Badge/index.ts')).toBe('export default () => null;\n');
    expect(await read('.env')).toMatch(/^PLITZI_SIGNING_SECRET=a{64}$/m);
    expect(await read('.env.example')).toBe('PLITZI_SIGNING_SECRET=\n');
    expect(fixed.findings.filter(finding => finding.area === 'layout').map(finding => finding.code)).toEqual([
      'plugin-name-invalid',
      'data-not-json'
    ]);
  });

  // `src/Data/` is `src/data/` to a macOS disk and not to Linux: renamed through a name of its own, the file kept.
  it('renames a folder that differs only in case, keeping what it holds', async () => {
    await fs.rm(path.join(project, 'src/data'), { recursive: true });
    await write('src/Data/stock.json', '{ "items": [] }\n');

    expect(findingOf(await run(), 'folder-near-miss')).toMatchObject({
      severity: 'warning',
      file: 'src/Data/',
      repair: 'moves src/Data/ → src/data/ — every import and package script naming it follows'
    });

    await run({ fix: true });

    expect(await fs.readdir(path.join(project, 'src'))).toContain('data');
    expect(await fs.readdir(path.join(project, 'src'))).not.toContain('Data');
    expect(await read('src/data/stock.json')).toBe('{ "items": [] }\n');
  });

  it('says data that is not JSON, which a push would be refused', async () => {
    await write('src/data/broken.json', '{ "a": ');

    const report = await run();

    expect(findingOf(report, 'data-invalid-json')).toMatchObject({ file: 'src/data/broken.json' });
  });

  it('builds the functions with the project’s own server, and says where they fail', async () => {
    await write('src/functions/index.ts', "import fs from 'node:fs';\nexport default { fs };\n");

    const report = await run();

    expect(findingOf(report, 'functions-do-not-build')).toMatchObject({
      file: 'src/functions/index.ts:1',
      message: 'node: cannot be imported'
    });
  });

  it('says the configs and settings that would leak a secret or stop the server', async () => {
    await write('.gitignore', 'node_modules\n');
    await write('.env', 'PLITZI_SIGNING_SECRET=short\n');
    const tsconfig: unknown = JSON.parse(await read('tsconfig.json'));
    await write(
      'tsconfig.json',
      `// comments are allowed\n${JSON.stringify({ ...(isRecord(tsconfig) ? tsconfig : {}), include: ['.plitzi'] }, null, 2)}`
    );

    const report = await run();

    expect(findingOf(report, 'env-not-ignored')?.severity).toBe('error');
    expect(findingOf(report, 'signing-secret-short')?.message).toContain('32');
    expect(findingOf(report, 'tsconfig-src-left-out')?.severity).toBe('error');
  });

  it('makes a tsconfig.json from before the base extend it, keeping only what the project changed', async () => {
    const base: unknown = JSON.parse(await read('.plitzi/tsconfig.base.json'));
    const options = isRecord(base) && isRecord(base.compilerOptions) ? base.compilerOptions : {};
    await write(
      'tsconfig.json',
      JSON.stringify(
        { compilerOptions: { ...options, noUnusedLocals: true }, include: ['.plitzi/**/*', 'src', 'scripts'] },
        null,
        2
      )
    );

    expect(findingOf(await run(), 'tsconfig-stands-alone')?.severity).toBe('warning');

    // A real Prettier where `install` left a stub: the repair writes with the project's own.
    const prettier = path.join(project, 'node_modules', 'prettier');
    await fs.rm(prettier, { recursive: true, force: true });
    await fs.symlink(path.dirname(createRequire(import.meta.url).resolve('prettier/package.json')), prettier, 'dir');
    await run({ fix: true });

    expect(JSON.parse(await read('tsconfig.json'))).toEqual({
      compilerOptions: { noUnusedLocals: true },
      include: ['.plitzi/**/*', 'src', 'scripts'],
      extends: './.plitzi/tsconfig.base.json'
    });
    // Written by the project's own Prettier: what `verify`'s format step then finds nothing in.
    expect(await read('tsconfig.json')).toContain('"include": [".plitzi/**/*", "src", "scripts"],');
    expect(findingOf(await run(), 'tsconfig-stands-alone')).toBeUndefined();
  });

  it('says a secret committed to git', async () => {
    try {
      execFileSync('git', ['init', '-q'], { cwd: project });
      execFileSync('git', ['add', '-f', '.env'], { cwd: project });
    } catch {
      // No git on this machine: nothing to test it against.
      return;
    }

    const report = await run();

    expect(findingOf(report, 'env-committed')).toMatchObject({ severity: 'error', file: '.env' });
  });

  it('says what package.json lost, and what is installed twice', async () => {
    const changed = await manifest();
    const scripts = isRecord(changed.scripts) ? { ...changed.scripts } : {};
    delete scripts.start;
    delete changed.type;
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));
    await installed('@plitzi/plitzi-sdk/node_modules/react', '18.0.0');

    const report = await run();

    expect(findingOf(report, 'not-esm')?.severity).toBe('error');
    expect(findingOf(report, 'script-missing')).toMatchObject({
      severity: 'error',
      message: expect.stringContaining('start') as unknown
    });
    expect(findingOf(report, 'duplicate-copy')?.message).toContain('react');
  });

  it('says a script that starts Node on a file, or watches a folder, that is not there', async () => {
    await fs.rm(path.join(project, 'src/functions'), { recursive: true });
    const changed = await manifest();
    const scripts = isRecord(changed.scripts)
      ? {
          ...changed.scripts,
          author: 'node .plitzi/authoring.ts',
          'start:dev': 'node --import @plitzi/sdk-server/env --watch-path=./src/functions src/main.ts'
        }
      : {};
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));

    const report = await run();

    expect(findingOf(report, 'watch-path-missing')?.message).toContain('./src/functions');
    expect(findingOf(report, 'script-target-missing')?.message).toContain('.plitzi/authoring.ts');
  });

  /** No file of the project reads `.env`: Node does, when the script that starts it says so. */
  it('says a script that runs the server’s code without reading .env', async () => {
    const changed = await manifest();
    const scripts = isRecord(changed.scripts) ? { ...changed.scripts, start: 'node src/main.ts' } : {};
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));

    const report = await run();

    expect(report.findings.filter(finding => finding.code === 'script-env-unread')).toEqual([
      expect.objectContaining({
        severity: 'warning',
        file: 'package.json',
        message: expect.stringContaining('The script start runs Node without reading .env') as unknown
      })
    ]);
  });

  // Written by a CLI that recorded nothing, and with a folder of the project's own watched: Plitzi's flags all the same.
  it('says a script carrying the flags Plitzi sets by itself, and the command that keeps what the project added', async () => {
    const changed = await manifest();
    const scripts = isRecord(changed.scripts)
      ? {
          ...changed.scripts,
          start: 'node --env-file-if-exists=.env src/main.ts',
          'start:dev':
            'node --import @plitzi/sdk-server/env --watch-path=./src/main.ts --watch-path=./src/config --watch-path=./src/panels src/main.ts'
        }
      : {};
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));
    await write('src/panels/index.ts', 'export {};\n');

    const report = await run();

    const outdated = report.findings.filter(finding => finding.code === 'script-outdated');
    expect(outdated.map(finding => finding.message)).toEqual([
      `The script start carries flags of Node's that Plitzi sets by itself now: "plitzi-server start" does the same.`,
      `The script start:dev carries flags of Node's that Plitzi sets by itself now: "plitzi-server dev --watch src/panels" does the same.`
    ]);
    expect(outdated[0]).toMatchObject({ severity: 'warning', fix: 'plitzi upgrade packages --write' });
  });

  // Deployed without the variable, the server was a development one: dev tools on, every action's trace in its answer.
  it('says a start:prod that does not run in production by itself', async () => {
    const changed = await manifest();
    const scripts = isRecord(changed.scripts)
      ? { ...changed.scripts, 'start:prod': 'node --env-file-if-exists=.env dist/main.js' }
      : {};
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));

    const report = await run();

    expect(report.findings.filter(finding => finding.code === 'start-prod-not-production')).toEqual([
      expect.objectContaining({ severity: 'warning', file: 'package.json' })
    ]);
    expect(report.findings.filter(finding => finding.code === 'script-env-unread')).toEqual([]);

    await write(
      'package.json',
      JSON.stringify({ ...changed, scripts: { ...scripts, 'start:prod': 'plitzi-server start' } }, null, 2)
    );
    expect(findingOf(await run(), 'start-prod-not-production')?.fix).toContain(
      '--production after plitzi-server start'
    );
  });

  /** Node's watcher, handed `--env-file`, watches the project's root: every write in it is a restart. */
  it('says a watched script reading .env with Node’s flag, which restarts on every write', async () => {
    const changed = await manifest();
    const scripts = isRecord(changed.scripts)
      ? { ...changed.scripts, 'start:dev': 'node --env-file-if-exists=.env --watch-path=./src/main.ts src/main.ts' }
      : {};
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));

    const report = await run();

    expect(findingOf(report, 'script-env-watched')).toMatchObject({
      severity: 'warning',
      fix: expect.stringContaining('node --import @plitzi/sdk-server/env') as unknown
    });
    expect(findingOf(report, 'script-env-unread')).toBeUndefined();
  });

  // The platform said this CLI is behind it (`account/behind.ts`): doctor says it again, with the step, while it holds.
  it('says the platform last spoken to is ahead of this CLI', async () => {
    expect(findingOf(await run(), 'cli-behind-platform')).toBeUndefined();

    const kept = path.join(configDir(), 'platform.json');
    await fs.mkdir(configDir(), { recursive: true });
    await fs.writeFile(kept, JSON.stringify({ api: 'https://api.plitzi.com', current: '99.0.0', cli: CLI_VERSION }));
    try {
      expect(findingOf(await run(), 'cli-behind-platform')).toMatchObject({
        severity: 'warning',
        message: expect.stringContaining('https://api.plitzi.com is on Plitzi 99.0.0') as unknown,
        fix: CLIENT_UPGRADE.cli
      });
    } finally {
      await fs.rm(kept, { force: true });
    }
  });

  it('fails on warnings only with --strict', async () => {
    await write('src/data/notes.txt', 'not data');

    expect((await run()).ok).toBe(true);
    expect(process.exitCode).toBeUndefined();
    expect((await run({ strict: true })).ok).toBe(false);
    expect(process.exitCode).toBe(1);
  });

  /**
   * The project as a 0.38.4 CLI laid it out: the space in `src/space.ts` and its parts in `src/site/`, `author` in
   * `src/`, its cache at the root.
   */
  const olderLayout = async (): Promise<void> => {
    const parts = (await fs.readdir(path.join(project, 'src/space'))).filter(file => file !== 'index.ts');
    await fs.mkdir(path.join(project, 'src/site'));
    for (const part of parts) {
      await fs.rename(path.join(project, 'src/space', part), path.join(project, 'src/site', part));
    }

    await fs.rename(path.join(project, 'src/space/index.ts'), path.join(project, 'src/space.ts'));
    await fs.rmdir(path.join(project, 'src/space'));
    // One level up: the parts beside it are in `site/` now, and the project's plugins one folder nearer.
    await write(
      'src/space.ts',
      (await read('src/space.ts'))
        .replaceAll("from './", "from './site/")
        .replaceAll("from '../plugins/", "from './plugins/")
    );
    await fs.rename(path.join(project, '.plitzi/author.ts'), path.join(project, 'src/author.ts'));
    const changed = await manifest();
    const scripts = isRecord(changed.scripts)
      ? { ...changed.scripts, author: 'node --env-file-if-exists=.env src/author.ts' }
      : {};
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));
    await write('.sdk-plugins/statCard@1.0.0/index.js', '');
    // Recorded as that CLI wrote them, where it wrote them.
    const record = await readScaffoldRecord(project);
    const files = new Map(Object.entries(record?.files ?? {}));
    files.delete('.plitzi/author.ts');
    files.set('src/author.ts', digestOf(await read('src/author.ts')));
    files.set('src/main.ts', digestOf(await read('src/main.ts')));
    await writeScaffoldRecord(project, record?.cli ?? '0.38.4', {
      files: Object.fromEntries(files),
      scripts: { ...record?.scripts, author: 'node --env-file-if-exists=.env src/author.ts' }
    });
  };

  it('says a layout an older CLI left, and checks nothing else against it', async () => {
    await olderLayout();

    const report = await run();

    expect(report.findings.filter(finding => finding.code === 'older-layout').map(finding => finding.file)).toEqual([
      'src/space.ts',
      'src/site/',
      'src/author.ts'
    ]);
    expect(findingOf(report, 'older-leftover')).toMatchObject({
      file: '.sdk-plugins/',
      repair: 'deletes .sdk-plugins/'
    });
    expect(report.areas.filter(area => area.status === 'skipped').map(area => area.area)).toContain('packages');
    // Taken for a project whose space is on Plitzi, it would have been told to set a key it does not need.
    expect(codes(report)).not.toContain('key-missing');
    expect(report.recommendations[0]).toEqual({ command: 'plitzi doctor --fix', fixes: 4 });
  });

  it('says with --fix --dry-run what it would repair, and changes nothing', async () => {
    await olderLayout();

    const report = await run({ fix: true, dryRun: true });

    expect(report.repaired.done).toBe(false);
    expect(report.repaired.repairs[0]).toContain('src/space.ts → src/space/index.ts');
    expect(await read('src/space.ts')).toContain("from './site/tokens.ts'");
  });

  it('moves an older layout with --fix — every import and script following — and the project is whole again', async () => {
    await olderLayout();
    // The CLI's own but for `.env`, which the move adds: a list lacking more of the CLI's lines is said on its own.
    await write('.gitignore', (await read('.gitignore')).replace(/^\.env\n/m, ''));

    const report = await run({ fix: true });

    // Its `author` works where it is now, and is still an older CLI's: `upgrade`'s to bring up to date, never a repair's.
    expect(codes(report)).toEqual(['script-outdated']);
    expect(report.ok).toBe(true);
    expect(await read('src/space/index.ts')).toContain("from './tokens.ts'");
    expect(await read('src/space/index.ts')).toContain("from '../plugins/StatCard/declaration.ts'");
    expect(await read('.plitzi/author.ts')).toContain('await projectSpace()');
    expect(await manifest()).toHaveProperty(['scripts', 'author'], 'node --env-file-if-exists=.env .plitzi/author.ts');
    await expect(fs.access(path.join(project, '.sdk-plugins'))).rejects.toThrow();
    expect(await read('.gitignore')).toContain('.env');
    expect(report.repaired.repairs).toEqual(
      expect.arrayContaining([expect.stringContaining('moves src/space.ts'), 'deletes .sdk-plugins/'])
    );
    // The CLI's files moved are still the CLI's: upgrade brings them up to date rather than leaving them as the project's.
    expect(
      report.findings.filter(finding => finding.code === 'machinery-yours').map(finding => finding.file)
    ).not.toEqual(expect.arrayContaining(['src/main.ts']));
    expect(
      report.findings.filter(finding => finding.code === 'machinery-yours').map(finding => finding.file)
    ).not.toEqual(expect.arrayContaining(['.plitzi/author.ts']));
  });

  it('moves the CLI’s older plitzi/ into .plitzi/ — the scripts, tsconfig and ignore files following, the CLI kept', async () => {
    for (const file of ['author.ts', 'tsconfig.base.json', 'assets.d.ts']) {
      await write(`plitzi/${file}`, await read(`.plitzi/${file}`));
      await fs.rm(path.join(project, '.plitzi', file));
    }

    await write(
      'tsconfig.json',
      `${JSON.stringify({ extends: './plitzi/tsconfig.base.json', include: ['plitzi', 'src'] }, null, 2)}\n`
    );
    await write('.prettierignore', 'node_modules\n\n# The CLI’s own files\nsrc/main.ts\nplitzi/author.ts\n');
    const changed = await manifest();
    const scripts = isRecord(changed.scripts)
      ? {
          ...changed.scripts,
          author: 'node --env-file-if-exists=.env plitzi/author.ts',
          check: 'plitzi page check',
          'start:preview': 'npm run author && npx plitzi run preview'
        }
      : {};
    await write('package.json', JSON.stringify({ ...changed, scripts }, null, 2));

    await run({ fix: true });

    expect(await manifest()).toMatchObject({
      scripts: {
        author: 'node --env-file-if-exists=.env .plitzi/author.ts',
        check: 'plitzi page check',
        'start:preview': 'npm run author && npx plitzi run preview'
      }
    });
    // A dot folder named bare is no folder to TypeScript: its files are named.
    expect(JSON.parse(await read('tsconfig.json'))).toMatchObject({
      extends: './.plitzi/tsconfig.base.json',
      include: ['.plitzi/**/*', 'src']
    });
    expect(await read('.prettierignore')).toContain('\n.plitzi/author.ts\n');
    await expect(fs.access(path.join(project, 'plitzi'))).rejects.toThrow();
  });

  it('says a tsconfig that names .plitzi bare reads none of it, and names its files with --fix', async () => {
    await write('tsconfig.json', (await read('tsconfig.json')).replace('".plitzi/**/*"', '".plitzi"'));

    expect(findingOf(await run(), 'tsconfig-cli-left-out')?.message).toContain('reads as nothing');
    await run({ fix: true });
    expect(await read('tsconfig.json')).toContain('".plitzi/**/*"');
    expect(findingOf(await run(), 'tsconfig-cli-left-out')).toBeUndefined();
  });

  /**
   * An older `src/main.ts` wrote the space to `tmp/space.json` on every save and read it back; today's is handed the
   * documents over IPC. Left behind, the file is said — and deleted only once nothing names it.
   */
  it('says the space an older server wrote to tmp/, and deletes it once no main.ts reads it', async () => {
    const today = await read('src/main.ts');
    await write('tmp/space.json', '{}');
    await write('src/main.ts', "const OFFLINE_DATA = path.join(PROJECT_ROOT, 'tmp/space.json');\n");

    const older = findingOf(await run(), 'older-leftover');

    expect(older).toMatchObject({ file: 'tmp/space.json' });
    expect(older?.fix).toContain('src/main.ts still imports it');
    expect(older).not.toHaveProperty('repair');

    await write('src/main.ts', today);
    const report = await run({ fix: true });

    expect(report.repaired.repairs).toContain('deletes tmp/space.json');
    await expect(fs.access(path.join(project, 'tmp/space.json'))).rejects.toThrow();
  });

  it('writes a signing secret with --fix where there is none', async () => {
    await write('.env', '# PORT=8080\n');

    const report = await run({ fix: true });

    expect(report.repaired.repairs).toContain('writes a new PLITZI_SIGNING_SECRET to .env');
    expect(await read('.env')).toMatch(/^PLITZI_SIGNING_SECRET=[0-9a-f]{64}$/m);
    expect(findingOf(report, 'signing-secret-missing')).toBeUndefined();
  });

  // A password with no account beside it: a run's looks pictured the sign-in five times.
  it('says a check password that names no account', async () => {
    await write('.env', 'PLITZI_CHECK_PASSWORD=demo\n');
    expect(findingOf(await run(), 'check-user-missing')).toMatchObject({ file: '.env' });

    await write('.env', 'PLITZI_CHECK_USER=dax\nPLITZI_CHECK_PASSWORD=demo\n');
    expect(findingOf(await run(), 'check-user-missing')).toBeUndefined();
  });

  it('refuses a folder that is not a project plitzi create wrote', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(home);
    await fs.writeFile(path.join(home, 'package.json'), '{"name":"other"}');
    said.length = 0;

    await doctor({});

    expect(said.join('\n')).toContain('this is not one');
    expect(process.exitCode).toBe(1);
  });
});

describe('the Node that runs a project', () => {
  it('is too old before Node 24, unpatched behind its line’s security release, and fine at it', () => {
    expect(nodeFindings('22.10.0').map(finding => finding.code)).toEqual(['node-too-old']);
    // Node 22, patched as it is, is a line the project does not run on.
    const [old] = nodeFindings('22.23.4');
    expect(old).toMatchObject({ code: 'node-too-old', severity: 'error' });
    expect(old.fix).toContain('nvm install 24.24.0');
    const [unpatched] = nodeFindings('24.14.1');
    expect(unpatched).toMatchObject({ code: 'node-unpatched', severity: 'warning' });
    expect(unpatched.fix).toContain('nvm install 24.24.0');
    // October's patch is behind December's: a server on it runs with the HTTP/2 crash CVE-2026-143941 open.
    expect(nodeFindings('24.22.1').map(finding => finding.code)).toEqual(['node-unpatched']);
    expect(nodeFindings('24.24.0')).toEqual([]);
    expect(nodeFindings('26.15.0')).toEqual([]);
  });
});
