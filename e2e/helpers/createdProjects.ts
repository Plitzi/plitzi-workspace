import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

import { unusedPort } from '@plitzi/sdk-kernel/http';

import type { ChildProcess } from 'node:child_process';

/**
 * The projects `plitzi create` writes, made with the CLI as it is published: packed and unpacked, so a file its `files`
 * leaves out is missing here as it would be for whoever installs it. The other packages are the workspace's, linked —
 * what the registry holds is `.github/workflows/new-project.yml`'s to check.
 */
const WORKSPACE = path.resolve(import.meta.dirname, '../..');
const ROOT = path.join(WORKSPACE, 'e2e/.artifacts/created');
const MODULES = path.join(ROOT, 'node_modules');
const CLI = path.join(MODULES, '@plitzi/cli');

/** How long a project's server may take to say it is ready. */
const READY_MS = 30_000;

/** The environment of somebody's terminal: Playwright's own colours, asked for beside `NO_COLOR`, are warned of by Node. */
const terminal = (env: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv => {
  const { FORCE_COLOR: _colour, ...rest } = process.env;

  return { ...rest, NO_COLOR: '1', ...env };
};

export type Ran = { code: number | null; output: string };

const run = (command: string, args: string[], cwd: string, env?: NodeJS.ProcessEnv): Promise<Ran> =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, env: terminal(env) });
    let output = '';
    const read = (chunk: Buffer): void => {
      output += chunk.toString();
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('error', reject);
    child.on('close', code => resolve({ code, output }));
  });

const mustRun = async (command: string, args: string[], cwd: string): Promise<void> => {
  const { code, output } = await run(command, args, cwd);
  if (code !== 0) {
    throw new Error(`[e2e] ${[path.basename(command), ...args].join(' ')} failed:\n${output}`);
  }
};

/** The CLI installed as published, among the workspace's packages. */
export const installPublishedCli = async (): Promise<void> => {
  await fs.rm(ROOT, { recursive: true, force: true });
  await fs.mkdir(CLI, { recursive: true });
  for (const scope of ['', '@plitzi']) {
    const from = path.join(WORKSPACE, 'node_modules', scope);
    const names = (await fs.readdir(from)).filter(name => name !== '@plitzi' && !(scope !== '' && name === 'cli'));
    await Promise.all(names.map(name => fs.symlink(path.join(from, name), path.join(MODULES, scope, name))));
  }

  const tarball = path.join(ROOT, 'cli.tgz');
  await mustRun('yarn', ['pack', '--out', tarball], path.join(WORKSPACE, 'apps/cli'));
  await mustRun('tar', ['-xzf', tarball, '--strip-components=1', '-C', CLI], ROOT);
};

/** The `plitzi` command, run in a project. */
export const plitzi = (args: string[], cwd: string = ROOT, env?: NodeJS.ProcessEnv): Promise<Ran> =>
  run(process.execPath, [path.join(CLI, 'dist/bin.js'), ...args], cwd, env);

/** A project as `create` writes it, by the folder it is in. */
export const createProject = async (mode: string, template: string): Promise<string> => {
  const dir = path.join(ROOT, `${mode}-${template}`);
  const { code, output } = await plitzi([
    'create',
    dir,
    '-m',
    mode,
    '-s',
    'local',
    '-t',
    template,
    '-p',
    'npm',
    '--no-install'
  ]);
  if (code !== 0) {
    throw new Error(`[e2e] plitzi create failed:\n${output}`);
  }

  return dir;
};

export type ServedProject = { origin: string; port: number; said: () => string; stop: () => Promise<void> };

/** A project's server, by the script its `package.json` starts it with, once it is ready. */
export const serveProject = async (dir: string, script = 'start'): Promise<ServedProject> => {
  const port = await unusedPort();
  const { scripts } = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf-8')) as {
    scripts: Record<string, string>;
  };
  // A program of `node_modules/.bin`, found as the package manager would: without its own process between.
  const [program, ...args] = scripts[script].split(' ');
  const child: ChildProcess = spawn(process.execPath, [path.join(MODULES, '.bin', program), ...args], {
    cwd: dir,
    env: terminal({ PORT: String(port) })
  });
  let output = '';
  const closed = new Promise<void>(resolve => child.once('close', () => resolve()));
  const stop = async (): Promise<void> => {
    child.kill();
    await closed;
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`[e2e] never ready:\n${output}`)), READY_MS);
      const read = (chunk: Buffer): void => {
        output += chunk.toString();
        if (output.includes('Ready in')) {
          clearTimeout(timer);
          resolve();
        }
      };
      child.stdout?.on('data', read);
      child.stderr?.on('data', read);
      void closed.then(() => {
        clearTimeout(timer);
        reject(new Error(`[e2e] ended before it was ready:\n${output}`));
      });
    });
  } catch (error) {
    await stop();
    throw error;
  }

  return { origin: `http://127.0.0.1:${String(port)}`, port, said: () => output, stop };
};
