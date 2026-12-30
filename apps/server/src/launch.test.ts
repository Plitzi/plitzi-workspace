import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { launch, planLaunch } from './launch';

import type { ChildProcess } from 'node:child_process';

const PRELOAD = pathToFileURL(path.resolve(import.meta.dirname, 'env.ts')).href;
const LAUNCH = pathToFileURL(path.resolve(import.meta.dirname, 'launch.ts')).href;

let root = '';
const children: ChildProcess[] = [];

const write = async (file: string, text: string): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await fs.writeFile(path.join(root, file), text);
};

const plan = (...argv: string[]) => planLaunch(argv, root, PRELOAD);

/** What the project's entry says of how it was started, a line of JSON each time it runs. */
const SAYS = `console.log(JSON.stringify({
  script: process.argv[1], args: process.argv.slice(2), mode: process.env.NODE_ENV ?? null, key: process.env.KEY ?? null
}));\n`;

/** The program run as `bin/plitzi-server.mjs` runs it, from this source. */
const start = (argv: string[], env: Record<string, string> = {}) => {
  const child = spawn(
    process.execPath,
    [
      '--conditions=@plitzi/source',
      '--input-type=module',
      '-e',
      `const { launch } = await import(${JSON.stringify(LAUNCH)}); await launch(${JSON.stringify(argv)}, ${JSON.stringify(PRELOAD)});`
    ],
    { cwd: root, env: { PATH: process.env.PATH ?? '', ...env }, stdio: ['ignore', 'pipe', 'pipe'] }
  );
  children.push(child);
  const said = { out: '', err: '' };
  child.stdout.on('data', (chunk: Buffer) => (said.out += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (said.err += chunk.toString()));
  const ended = new Promise<number | null>(resolve => child.once('close', code => resolve(code)));

  return {
    said,
    ended,
    runs: () => said.out.split('\n').flatMap(line => (line.startsWith('{') ? [JSON.parse(line) as unknown] : []))
  };
};

beforeEach(async () => {
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-launch-')));
  await write('package.json', '{ "type": "module" }');
  await write('src/main.ts', SAYS);
});

afterEach(async () => {
  for (const child of children.splice(0)) {
    child.kill('SIGKILL');
  }

  await fs.rm(root, { recursive: true, force: true });
});

describe('what plitzi-server runs', () => {
  it('is none of these for a release step, which is another part of the program', () => {
    expect(plan('migrate', 'apply')).toBeUndefined();
    expect(plan()).toBeUndefined();
  });

  it('serves the source, or in production what the build wrote', async () => {
    expect(plan('start')).toEqual({ kind: 'run', file: 'src/main.ts', args: [], production: false });
    expect(plan('start', '--production')).toEqual({
      kind: 'refused',
      why: 'dist/main.js is not there: npm run build writes it.'
    });

    await write('dist/main.js', SAYS);
    expect(plan('start', '--production')).toMatchObject({ kind: 'run', file: 'dist/main.js', production: true });
  });

  // `--prod` handed on to the project unsaid would serve a development server to visitors.
  it('refuses a flag it does not know, and hands the project its own after --', () => {
    expect(plan('start', '--prod')).toMatchObject({
      kind: 'refused',
      why: expect.stringContaining('--prod') as unknown
    });
    expect(plan('start', '--verbose', '--', '--mine')).toMatchObject({ args: ['--verbose', '--mine'] });
  });

  it('watches the server’s own code and nothing else: neither the space, the plugins nor what the server writes', async () => {
    for (const folder of ['config', 'actions', 'functions', 'runtime', 'adapters', 'space', 'plugins']) {
      await fs.mkdir(path.join(root, 'src', folder));
    }

    expect(plan('dev')).toEqual({
      kind: 'watch',
      nodeArgs: [
        '--import',
        PRELOAD,
        '--watch-path=src/main.ts',
        '--watch-path=src/config',
        '--watch-path=src/actions',
        '--watch-path=src/functions',
        '--watch-path=src/runtime',
        '--watch-path=src/adapters',
        'src/main.ts'
      ]
    });
  });

  it('watches a folder of the project’s own, refusing one that is not there, and opens the inspector', async () => {
    expect(plan('dev', '--watch', 'src/panels')).toMatchObject({
      kind: 'refused',
      why: expect.stringContaining('--watch src/panels') as unknown
    });

    await fs.mkdir(path.join(root, 'src/panels'));
    expect(plan('dev', '--inspect', '--watch', 'src/panels')).toMatchObject({
      nodeArgs: ['--import', PRELOAD, '--inspect', '--watch-path=src/main.ts', '--watch-path=src/panels', 'src/main.ts']
    });
    expect(plan('dev', '--inspect=0.0.0.0:9300')).toMatchObject({
      nodeArgs: expect.arrayContaining(['--inspect=0.0.0.0:9300']) as unknown
    });
  });

  it('builds a project, leaving to node_modules what it names', async () => {
    expect(plan('build')).toEqual({ kind: 'build', external: [] });
    expect(plan('build', '--external', 'a', '--external', '@b/c')).toEqual({ kind: 'build', external: ['a', '@b/c'] });
    await fs.rm(path.join(root, 'src/main.ts'));
    expect(plan('build')).toMatchObject({ kind: 'refused' });
  });

  it('authors a project whose space is its own', async () => {
    expect(plan('author')).toMatchObject({ kind: 'refused' });
    await write('.plitzi/author.ts', SAYS);
    expect(plan('author', '--json')).toMatchObject({ kind: 'run', file: '.plitzi/author.ts', args: ['--json'] });
  });
});

describe('the process it runs', () => {
  it('is as node would run the file, its .env read first and what the environment sets kept', async () => {
    await write('.env', 'KEY=from-the-file\nNODE_ENV=development\n');
    await write('dist/main.js', SAYS);

    const source = start(['start', '--', '--mine']);
    const built = start(['start', '--production'], { KEY: 'from-outside' });
    expect(await Promise.all([source.ended, built.ended])).toEqual([0, 0]);

    // The script's own path says whether the project runs built: its modules are found by it.
    expect(source.runs()).toEqual([
      { script: path.join(root, 'src/main.ts'), args: ['--mine'], mode: 'development', key: 'from-the-file' }
    ]);
    expect(built.runs()).toEqual([
      { script: path.join(root, 'dist/main.js'), args: [], mode: 'production', key: 'from-outside' }
    ]);
  });

  it('says what it was asked wrongly, and exits 2', async () => {
    const wrong = start(['start', '--prod']);
    expect(await wrong.ended).toBe(2);
    expect(wrong.said.err).toContain('--prod');
    expect(wrong.said.err).toContain('dev [--inspect');
  });

  it('starts again on a save to the server’s code, and not on what the server writes', async () => {
    await write('.env', 'KEY=a\n');
    await write('src/config/serverOptions.ts', 'export const options = 1;\n');
    const dev = start(['dev']);
    await vi.waitFor(() => expect(dev.runs()).toHaveLength(1), { timeout: 10_000 });

    await write('tmp/dev-server.json', '{}');
    await new Promise(resolve => setTimeout(resolve, 700));
    expect(dev.runs()).toHaveLength(1);

    await write('.env', 'KEY=b\n');
    // Saved until it is heard: macOS drops what is written while a watch starts.
    await vi.waitFor(
      async () => {
        await write('src/config/serverOptions.ts', `export const options = ${String(Date.now())};\n`);
        await new Promise(resolve => setTimeout(resolve, 400));
        expect(dev.runs().length).toBeGreaterThan(1);
      },
      { timeout: 10_000 }
    );
    expect(dev.runs().at(-1)).toMatchObject({ key: 'b' });
  }, 25_000);
});

describe('plitzi-server build', () => {
  // In this process: what bundles a project is imported as the package's build has it, not as Node reads its source.
  const build = async (): Promise<string> => {
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    const said = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    await launch(['build'], PRELOAD);

    return said.mock.calls.join('');
  };

  afterEach(() => {
    vi.restoreAllMocks();
    process.exitCode = undefined;
  });

  it('writes what start --production serves', async () => {
    expect(await build()).toContain('[build] 1 modules of the project');
    vi.restoreAllMocks();

    const served = start(['start', '--production']);
    expect(await served.ended).toBe(0);
    expect(served.runs()).toMatchObject([{ script: path.join(root, 'dist/main.js'), mode: 'production' }]);
  });

  it('fails on what does not bundle, which esbuild has said, with no stack of its own', async () => {
    await write('src/main.ts', "import 'a-package-nobody-has';\n");

    expect(await build()).toBe('');
    expect(process.exitCode).toBe(1);
  });
});
