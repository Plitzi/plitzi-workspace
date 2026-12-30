import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import create from './create';
import { scaffold } from '../../scaffold';
import { RETIRED_MACHINERY } from '../../scaffold/machinery';
import { CLI_DIR, REPORTS_DIR, TSCONFIG_BASE } from '../../scaffold/paths';
import { NODE_RANGE } from '../../scaffold/project';

import type { CreateAnswers } from '../../scaffold';

/**
 * The manager's version is asked of the manager itself, which runs it — and where `corepack enable` put a shim, the
 * first `pnpm --version` downloads pnpm. A test that wrote a pnpm project timed out on a runner over that download, so
 * the answer is fixed here: what is under test is the project, not which managers this machine has.
 */
vi.mock('../../scaffold/packageManager', async importOriginal => ({
  ...(await importOriginal<typeof import('../../scaffold/packageManager')>()),
  detectManagerVersion: () => '10.0.0'
}));

/**
 * The scaffold is a promise about the first five minutes: install, start, see a page. What is asserted is the
 * shape somebody depends on — the files exist, the space is theirs to edit, a secret is only ever in the file
 * git ignores, and a directory with work in it is never written over.
 */

const answers = (over: Partial<CreateAnswers> = {}): CreateAnswers => ({
  name: 'demo',
  mode: 'server',
  source: 'local',
  key: '',
  environment: 'main',
  packageManager: 'npm',
  ...over
});

const inTemp = async (run: (dir: string) => Promise<void>): Promise<void> => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'plitzi-cli-'));
  try {
    await run(dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
};

/** Runs `run` as if a person were at the terminal: vitest's streams are not TTYs, and neither is an agent's shell. */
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

describe('the scaffold', () => {
  it('gives a local project the space as its own source', () => {
    const files = scaffold(answers());

    expect(files['src/space/index.ts']).toContain("from '@plitzi/sdk-authoring'");
    expect(files['src/space/index.ts']).toContain("name: 'demo'");
    // Relative imports would resolve to nothing outside the package the copy came from: the one that climbs out of the
    // folder is the project's own plugin, which the project has.
    expect(files['src/space/index.ts'].match(/from '\.\.[^']*'/g) ?? []).toEqual([
      "from '../plugins/StatCard/declaration.ts'"
    ]);
    expect(files['src/plugins/StatCard/declaration.ts']).toBeDefined();
  });

  /** Who works its runs of agents: a developer and a designer, the harness's models, every role the CLI knows, said. */
  it('gives every project a .plitzi/team.json to start from, committed, that says each role', () => {
    for (const mode of ['server', 'client'] as const) {
      const files = scaffold(answers({ mode }));
      const team: unknown = JSON.parse(files['.plitzi/team.json']);

      expect(team).toMatchObject({
        version: 1,
        // One to two developers, and none to one tester, scout and designer — each on demand.
        agents: [
          { name: 'dev', roles: ['developer'], count: 2, min: 1 },
          { name: 'design', roles: ['designer'], min: 0 },
          { name: 'test', roles: ['tester'], min: 0 },
          { name: 'scout', roles: ['scout'], min: 0 }
        ],
        about: {
          roles: {
            designer: expect.any(String) as unknown,
            tester: expect.any(String) as unknown,
            scout: expect.any(String) as unknown
          }
        }
      });
      // The models are the file's: the lead on the strongest, every agent on the one it names.
      expect(team).toHaveProperty('lead', { model: 'claude-opus-5-5', effort: 'high' });
      expect(files['.gitignore'].split('\n')).not.toContain('.plitzi');
    }
  });

  /** `.env` is out of git; `.env.example` is how a clone learns what to put in it — the same keys, no secret. */
  it('gives every project a .env and, committed, a .env.example naming the same settings with no secret', () => {
    const keysOf = (env: string): string[] => env.match(/^[A-Z_]+(?==)/gm) ?? [];
    for (const mode of ['server', 'client'] as const) {
      for (const source of ['local', 'cloud'] as const) {
        const files = scaffold(answers({ mode, source, key: 'the-key' }));
        const ignored = files['.gitignore'].split('\n');

        expect(keysOf(files['.env.example'])).toEqual(keysOf(files['.env']));
        expect(files['.env.example']).not.toContain('the-key');
        expect(files['.env.example']).toMatch(/^# The settings \.env holds, with no secret in them/);
        expect(ignored).toContain('.env');
        expect(ignored).not.toContain('.env.example');
      }
    }

    // A browser project's own space reads no key: Vite's `.env`, for what the page reads as `VITE_*`.
    expect(keysOf(scaffold(answers({ mode: 'client' }))['.env'])).toEqual([]);
    expect(scaffold(answers({ mode: 'client' }))['.env']).toContain('VITE_');
  });

  it('gives a cloud project no space, and reads the live one instead', () => {
    const files = scaffold(answers({ source: 'cloud', key: 'k' }));

    expect(files['src/space/index.ts']).toBeUndefined();
    expect(files['src/main.ts']).toContain("cloud: { name: 'demo' }");
  });

  it('renders on a server or in the browser, and says so in what it installs', () => {
    const server = JSON.parse(scaffold(answers())['package.json']) as {
      dependencies: Record<string, string>;
    };
    const client = JSON.parse(scaffold(answers({ mode: 'client' }))['package.json']) as {
      dependencies: Record<string, string>;
      scripts: Record<string, string>;
    };

    expect(server.dependencies['@plitzi/sdk-server']).toBeTruthy();
    expect(client.dependencies['@plitzi/plitzi-sdk']).toBeTruthy();
    expect(client.scripts.start).toBe('vite');
    // One line per type error, which an agent reads whole, and what it read kept in tmp/: the CLI's options, not flags.
    expect(client.scripts.typecheck).toBe('tsc --noEmit');
    expect(JSON.parse(scaffold(answers({ mode: 'client' }))['.plitzi/tsconfig.base.json'])).toMatchObject({
      compilerOptions: {
        pretty: false,
        incremental: true,
        tsBuildInfoFile: '../tmp/plitzi-cache/checks/tsc.tsbuildinfo'
      }
    });
  });

  /** The loop the client mode exists for: a save updates the page without reloading it. */
  it('accepts the space module for hot replacement in the browser', () => {
    const files = scaffold(answers({ mode: 'client' }));

    expect(files['src/main.ts']).toContain("import.meta.hot.accept('./space/index.ts'");
    expect(files['src/main.ts']).toContain('mounted?.unmount()');
  });

  /**
   * No server of Plitzi's answers for a browser-rendered page: the dev tools' sheets, which the SDK looks for beside
   * its own module — where Vite does not put them — and Plitzi's icon answered 404, and the first `verify` failed.
   */
  it('gives a browser-rendered page what a server of Plitzi’s would have answered', () => {
    for (const source of ['local', 'cloud'] as const) {
      const files = scaffold(answers({ mode: 'client', source }));

      expect(files['src/main.ts']).toContain(
        "import devToolsStyle from '@plitzi/plitzi-sdk/plitzi-sdk-devtools.css?url';"
      );
      expect(files['src/main.ts']).toContain('sdkDevToolsStylePath: devToolsStyle');
      expect(files['src/main.ts']).toContain('sdkIconsStylePath: iconsStyle');
      expect(files['index.html']).toContain('href="/_plitzi/favicon.svg"');
      expect(files['public/_plitzi/favicon.svg']).toContain('<svg');
      // CSS side-effect imports, `?url` and `import.meta.env` are its declarations.
      expect(files['.plitzi/tsconfig.base.json']).toContain('vite/client');
    }
  });

  /**
   * Every command the project quotes is one its owner can paste.
   *
   * A scaffold that prints `npm install` at somebody who works in Yarn does not merely read wrong — it is how a
   * project ends up with two lockfiles, and the second one is the one nobody notices.
   */
  it('speaks the package manager it was asked for, everywhere it says a command', () => {
    const files = scaffold(answers({ packageManager: 'yarn' }));

    expect(files['README.md']).toContain('yarn install');
    expect(files['README.md']).toContain('yarn visual');
    expect(files['README.md']).not.toContain('npm ');
    // Playwright starts the project itself, so this is the one place a wrong name fails rather than misleads.
    expect(files['playwright.config.ts']).toContain("command: 'yarn start'");
  });

  it('gives npm the `run` its scripts need, and pnpm the short form', () => {
    expect(scaffold(answers({ packageManager: 'npm' }))['README.md']).toContain('npm run visual');
    expect(scaffold(answers({ packageManager: 'pnpm' }))['README.md']).toContain('pnpm visual');
  });

  /**
   * Yarn installs Plug'n'Play by default, and the project runs straight from `node_modules`. The linker is pinned so
   * all three managers produce a project that runs.
   */
  it('pins Yarn to the layout the other two already give it', () => {
    expect(scaffold(answers({ packageManager: 'yarn' }))['.yarnrc.yml']).toContain('nodeLinker: node-modules\n');
    expect(scaffold(answers({ packageManager: 'yarn' }))['.gitignore']).toContain('.yarn/*');
    expect(scaffold(answers({ packageManager: 'npm' }))['.yarnrc.yml']).toBeUndefined();
  });

  /**
   * The first install succeeds on release day, under all three managers.
   *
   * Each was verified failing without these: pnpm stops on the esbuild build it skipped (ERR_PNPM_IGNORED_BUILDS),
   * Yarn quarantines every `@plitzi/*` published in the last day (YN0016), and npm lists unreviewed install scripts
   * it has announced it will start blocking.
   */
  it('lets the first install through under each manager, and exempts only what the CLI ships', () => {
    const yarn = scaffold(answers({ packageManager: 'yarn' }));
    const pnpm = scaffold(answers({ packageManager: 'pnpm' }));
    const npm = JSON.parse(scaffold(answers({ packageManager: 'npm' }))['package.json']) as {
      allowScripts?: Record<string, boolean>;
    };

    expect(yarn['.yarnrc.yml']).toContain('npmPreapprovedPackages:\n  - "@plitzi/*"');
    expect(pnpm['pnpm-workspace.yaml']).toContain('allowBuilds:\n  esbuild: true');
    expect(pnpm['pnpm-workspace.yaml']).toContain("minimumReleaseAgeExclude:\n  - '@plitzi/*'");
    expect(npm.allowScripts).toEqual({ esbuild: true, fsevents: false });
    expect(JSON.parse(pnpm['package.json'])).not.toHaveProperty('allowScripts');
    expect(scaffold(answers({ packageManager: 'npm' }))['pnpm-workspace.yaml']).toBeUndefined();
  });

  /** A new project installs with no advisory line: what its tools pull in is moved past one, under each manager. */
  it('moves the advised packages past their advisory under each manager', () => {
    const npm = JSON.parse(scaffold(answers({ packageManager: 'npm' }))['package.json']) as { overrides?: unknown };
    const yarn = JSON.parse(scaffold(answers({ packageManager: 'yarn' }))['package.json']) as { resolutions?: unknown };
    const pnpm = scaffold(answers({ packageManager: 'pnpm' }));

    expect(npm.overrides).toEqual({ minimatch: '^11.0.1' });
    expect(yarn.resolutions).toEqual({ minimatch: '^11.0.1' });
    expect(pnpm['pnpm-workspace.yaml']).toContain("overrides:\n  minimatch: '^11.0.1'");
  });

  /** Verified against Yarn 4.9.4, which refuses the whole `.yarnrc.yml` over a setting it does not know. */
  it('writes the Yarn age-gate exemption only for a Yarn that has the gate', () => {
    const rc = (managerVersion?: string): string =>
      scaffold(answers({ packageManager: 'yarn', managerVersion }))['.yarnrc.yml'];

    expect(rc('4.9.4')).toBe('nodeLinker: node-modules\n');
    expect(rc('4.10.0')).toContain('npmPreapprovedPackages');
    expect(rc('4.17.0')).toContain('npmPreapprovedPackages');
    expect(rc(undefined)).toContain('npmPreapprovedPackages');
  });

  /** The space is named after the project, and the url it derives every id from has to stay a DNS label. */
  it('names the space after the project, slugging what ids are derived from', () => {
    const source = scaffold(answers({ name: 'My Site' }))['src/space/index.ts'];

    expect(source).toContain("name: 'My Site'");
    expect(source).toContain("permanentUrl: 'my-site'");
    expect(source).not.toContain('New space');
  });

  /**
   * The one fact about Plitzi a page of built-in elements cannot show.
   *
   * The catalogue covers a page; it does not cover whatever this particular product is about. That gap is closed
   * by a React component and a line of registration, and a project with no example of it leaves people assuming
   * the catalogue is the ceiling — so the scaffold ships one, hosted by the space and rendered on the page.
   */
  it("carries a plugin of the project's own, hosted by the space", () => {
    const files = scaffold(answers());

    expect(files['src/plugins/StatCard/StatCard.tsx']).toContain('export interface StatCardProps');
    expect(files['src/plugins/StatCard/index.ts']).toContain('export default StatCard');
    expect(files['.plitzi/README.md']).toContain('defineElement');
    // The element that renders it — authored from its declaration — and the attributes that reach the component as props.
    expect(files['src/space/index.ts']).toContain('const statCard = defineElement(statCardDeclaration);');
    expect(files['src/space/index.ts']).toContain(
      "import statCardDeclaration from '../plugins/StatCard/declaration.ts';"
    );
    expect(files['src/space/index.ts']).toContain("label: 'Page views'");
  });

  // A number the page shows is the project's own from its first render: counted by its server, never written in.
  it('feeds the plugin from a server action that counts the page, with a server', () => {
    const files = scaffold(answers());

    expect(files['src/actions/views.ts']).toContain("trigger: { type: 'render', access: 'public' }");
    expect(files['src/actions/views.ts']).toContain("task: 'kv.increment'");
    expect(files['src/space/index.ts']).toContain("runtime: 'server',");
    expect(files['src/space/index.ts']).toContain("action: 'page-views',");
    expect(files['src/space/index.ts']).toContain("bind: { value: 'views.views' }");
    expect(files['public/data/stats.json']).toBeUndefined();
  });

  // A client project serves `public/`, so its numbers come from a data file through a provider — and say they are a
  // sample, since nothing counted them.
  it('feeds the plugin from a data file the project serves, said to be a sample, in client mode', () => {
    const files = scaffold(answers({ mode: 'client' }));

    expect(JSON.parse(files['public/data/stats.json'])).toMatchObject({ value: 12480 });
    expect(files['src/space/index.ts']).toContain("query: '/data/stats.json'");
    expect(files['src/space/index.ts']).toContain("value: 'stats.data.value'");
    expect(files['src/space/index.ts']).toContain("label: 'Sample — public/data/stats.json'");
    expect(files['src/actions/views.ts']).toBeUndefined();
  });

  it('pictures and checks a page from the command line, with the CLI it installs', () => {
    const files = scaffold(answers({ mode: 'client' }));
    const { scripts, devDependencies } = JSON.parse(files['package.json']) as {
      scripts: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    expect(scripts.shot).toBe('plitzi page shot');
    expect(scripts.check).toBe('plitzi page check');
    expect(devDependencies['@plitzi/cli']).toMatch(/^\^\d+\.\d+\.\d+/);
    expect(files['scripts/shot.ts']).toBeUndefined();
  });

  /**
   * `compile` is what makes a server-mode plugin part of the HTML rather than something hydration adds later.
   * The browser build has no server to compile anything, so it registers the component it already bundles. Both find
   * the plugins by folder, so one `plitzi plugin add` writes is registered with no line of this file changed.
   */
  it('registers every plugin folder the way each mode can actually render it', () => {
    const server = scaffold(answers())['src/main.ts'];
    const client = scaffold(answers({ mode: 'client' }))['src/main.ts'];

    // `serveProject` registers each folder of `src/plugins`, built on the server and rendered there — and Vite each
    // one's entry, `index.ts` or `index.tsx`, as the server does.
    expect(server).toContain("import { serveProject } from '@plitzi/sdk-server/project';");
    expect(client).toContain("import.meta.glob<{ default: PluginComponent }>('./plugins/*/index.{ts,tsx}'");
    expect(client).toContain('{ component: module.default }');
    expect(client).not.toContain("import StatCard from './plugins/StatCard';");
  });

  /**
   * Everything a project writes for itself is in `tmp/`, ignored; what the CLI records about it is in `.plitzi/`,
   * committed — a clone without it could not pull or push.
   */
  it('ignores what a project writes for itself, and keeps what the CLI records', () => {
    for (const mode of ['server', 'client'] as const) {
      const ignored = scaffold(answers({ mode }))['.gitignore'].split('\n');
      expect(ignored).toContain('tmp');
      expect(ignored.some(line => line.startsWith('.plitzi') || line.startsWith('.sdk-plugins'))).toBe(false);
    }
  });

  // A run's reports are committed with the project, for its team and to send to Plitzi — the agents' scripts in
  // them are no code of the project's to typecheck, lint or format.
  it('keeps what runs and agents report committed, and out of its typecheck, lint and format', () => {
    for (const mode of ['server', 'client'] as const) {
      const files = scaffold(answers({ mode }));
      expect(files['.gitignore'].split('\n')).not.toContain(REPORTS_DIR);
      expect(files['.prettierignore'].split('\n')).toContain(REPORTS_DIR);
      expect(files['eslint.config.mjs']).toContain(`'${REPORTS_DIR}'`);
      const base = JSON.parse(files[TSCONFIG_BASE]) as { exclude?: string[] };
      expect(base.exclude?.map(each => path.posix.join(CLI_DIR, each))).toEqual([REPORTS_DIR]);
    }
  });

  /** One answer to "how should this be laid out", and no fight between the two tools on save. */
  it('formats and lints itself, with Prettier owning layout', () => {
    const files = scaffold(answers());
    const { scripts, devDependencies } = JSON.parse(files['package.json']) as {
      scripts: Record<string, string>;
      devDependencies: Record<string, string>;
    };

    // Each keeping what it read, in tmp/: a check run again reads only what changed.
    expect(scripts.lint).toBe('eslint . --cache --cache-location tmp/plitzi-cache/checks/eslint.json');
    expect(scripts.format).toBe('prettier --write . --cache --cache-location tmp/plitzi-cache/checks/prettier.json');
    expect(devDependencies.prettier).toBeTruthy();
    expect(devDependencies['typescript-eslint']).toBeTruthy();
    // Last in the config, so it can switch off the stylistic rules the earlier entries turned on.
    expect(files['eslint.config.mjs'].trimEnd().endsWith('eslintConfigPrettier\n);')).toBe(true);
    expect(JSON.parse(files['.prettierrc'])).toMatchObject({ printWidth: 120, singleQuote: true });
  });

  /**
   * `@eslint/js` declares the `eslint` it was written for as a peer, and npm refuses a tree that disagrees — so a
   * major apart is not a lint problem but a project whose very first `npm install` fails.
   */
  it('installs the eslint its own lint config is written for', () => {
    const { devDependencies } = JSON.parse(scaffold(answers())['package.json']) as {
      devDependencies: Record<string, string>;
    };
    const major = (range = ''): string => range.replace(/^\D*/, '').split('.')[0] ?? '';

    expect(major(devDependencies.eslint)).toBe(major(devDependencies['@eslint/js']));
  });

  /** A space grows pages, and a test pinned to the home page stops covering it the moment it does. */
  it('checks every page the space has, not only the home page', () => {
    const spec = scaffold(answers())['visual/home.spec.ts'];

    expect(spec).toContain('Object.values(handles.pages)');
    expect(spec).toContain('openPage(page, pageHandle.path');
    // What a bare visit cannot show is not held against the page: a session, a permission, a route param, a condition.
    expect(spec).toContain(
      "pageHandle.accessLevel !== 'authenticated' && pageHandle.access === undefined && pageHandle.params.length === 0"
    );
    // The condition, the list row and the boxless provider are set aside by `inspectPage`, from what authoring knows.
    expect(spec).toContain('inspectPage(page, handles, { page: pageHandle.id })');
  });

  /**
   * Node runs the project's TypeScript itself: no transpiler loads beside the server, whose loader thread cost more
   * memory than the server. What that needs is checked by `tsc` rather than discovered at `npm start`.
   */
  it('runs its TypeScript on Node alone, in either mode', () => {
    for (const mode of ['client', 'server'] as const) {
      const files = scaffold(answers({ mode }));
      const { scripts, devDependencies, engines } = JSON.parse(files['package.json']) as {
        scripts: Record<string, string>;
        devDependencies: Record<string, string>;
        engines: Record<string, string>;
      };
      const { compilerOptions } = JSON.parse(files['.plitzi/tsconfig.base.json']) as {
        compilerOptions: Record<string, unknown>;
      };

      // A server project's with `.env` read, as its server has it when it authors the same space on a save.
      expect(scripts.author).toBe(mode === 'server' ? 'plitzi-server author' : 'node .plitzi/author.ts');
      expect(devDependencies.tsx).toBeUndefined();
      expect(engines.node).toBe(NODE_RANGE);
      expect(compilerOptions).toMatchObject({
        allowImportingTsExtensions: true,
        verbatimModuleSyntax: true,
        erasableSyntaxOnly: true,
        // The space's data by its alias, from the CLI's folder the base sits in.
        paths: { '@data/*': ['../src/data/*'] }
      });
      expect(files['.plitzi/author.ts']).toContain('await projectSpace()');
    }

    const server = JSON.parse(scaffold(answers({ mode: 'server' }))['package.json']) as {
      scripts: Record<string, string>;
    };
    expect(server.scripts.start).toBe('plitzi-server start');
  });

  // Every flag Node needs to run the server is Plitzi's to know: written in each project, they were unreadable there
  // and stayed as they were when Plitzi's changed.
  it('writes no flag of Node’s in the scripts that run the server', () => {
    const { scripts } = JSON.parse(scaffold(answers({ mode: 'server' }))['package.json']) as {
      scripts: Record<string, string>;
    };

    expect(Object.fromEntries(Object.entries(scripts).filter(([name]) => /^(start|author)/.test(name)))).toEqual({
      start: 'plitzi-server start',
      'start:dev': 'plitzi-server dev',
      'start:dev-inspect': 'plitzi-server dev --inspect',
      'start:prod': 'plitzi-server start --production',
      'start:preview': 'plitzi run preview',
      author: 'plitzi-server author'
    });
  });

  /**
   * Production runs JavaScript, bundled: stripping types loads a TypeScript transformer into the server for its whole
   * life (~10 MB), and Node links every module it imports — so a deployment runs what `build` wrote: the server's
   * bundle (`@plitzi/sdk-server/bundle`). The plugins stay source — the page server builds them.
   */
  it('bundles the server for production with the server’s own rules, and retires the tsc build', () => {
    const files = scaffold(answers({ mode: 'server' }));
    const { scripts } = JSON.parse(files['package.json']) as { scripts: Record<string, string> };

    expect(scripts.build).toBe('plitzi-server build');
    // Production by itself: without it a deployed server is a development one.
    expect(scripts['start:prod']).toBe('plitzi-server start --production');
    for (const older of ['.plitzi/build.ts', 'tsconfig.build.json']) {
      expect(files[older]).toBeUndefined();
      expect(RETIRED_MACHINERY[older]).toBe('package.json');
    }

    // The same project from `src/main.ts` and from `dist/main.js`: the folder its scripts run in.
    expect(files['src/main.ts']).toContain('space: authorProjectSpace');
  });

  // Claude Code finds the skill on its own; any other agent looks for AGENTS.md, and CLAUDE.md imports it.
  it('tells any agent where to start, with the commands this project really has', () => {
    const local = scaffold(answers());
    const cloud = scaffold(answers({ source: 'cloud' }));

    expect(local['AGENTS.md']).toContain('.claude/skills/plitzi-authoring/SKILL.md');
    expect(local['AGENTS.md']).toMatch(/`npm run author` \| author the space/);
    expect(local['AGENTS.md']).toMatch(/`npm run lint:space` \| how the space's source is written/);
    expect(local['CLAUDE.md']).toBe('@AGENTS.md\n@SPACE.md\n@NOTES.md\n');
    // The project's own notes, which AGENTS.md sends every agent to and upgrade never touches.
    expect(local['AGENTS.md']).toContain('`NOTES.md`');
    expect(local['NOTES.md']).toContain('own notes');
    // A space that lives in Plitzi has no `author` script to run, and no source to lint.
    expect(cloud['AGENTS.md']).not.toContain('run author');
    expect(cloud['AGENTS.md']).not.toContain('lint:space');
    expect(JSON.parse(local['package.json'])).toMatchObject({ scripts: { 'lint:space': 'plitzi space lint' } });
    expect(JSON.parse(cloud['package.json'])).not.toHaveProperty(['scripts', 'lint:space']);
    // The job is the agent's own by default; a team of agents is asked for, and its commands are the team's alone.
    expect(local['AGENTS.md']).toContain('## Alone, or a team of agents');
    expect(local['AGENTS.md']).toContain('npx plitzi run start "<the ask>"');
    expect(local['AGENTS.md']).toContain('never use them on a job of your own');
    expect(cloud['AGENTS.md']).not.toContain('a team of agents');
  });

  /** The three facts that cost the most to find out, and the files that cost the most to read for nothing. */
  it('tells an agent the port, where data goes, how to look, and what not to open', () => {
    const server = scaffold(answers({ mode: 'server' }))['AGENTS.md'];
    const client = scaffold(answers({ mode: 'client', source: 'cloud' }))['AGENTS.md'];

    expect(server).toContain('tmp/dev-server.json');
    expect(server).toContain('`src/data/*.json`: the server reads it and never serves it');
    expect(server).toContain('`npm run check -- / --width 1440,390`');
    expect(server).toContain('`npm run shot -- / --width 390`');
    expect(server).toMatch(/## Do not read\n\n- `tmp\/`/);
    expect(server).toContain('`public/` is on the internet.');
    expect(server).toContain('## Keep the project clean');
    expect(server).toContain('data describe src/data/<file>.json');
    expect(scaffold(answers({ mode: 'client' }))['AGENTS.md']).toContain('data describe public/data/<file>.json');
    expect(client).toContain('Vite on 5173');
    expect(client).not.toContain('offline-data.json');
    expect(client).not.toContain('.sdk-plugins');
    expect(client).toContain('`public/` is on the internet.');
  });

  /** A project about to be something specific: no tour to delete, no example plugin to rewrite. */
  it('starts a blank project from an empty space, with no example plugin', () => {
    for (const mode of ['server', 'client'] as const) {
      const files = scaffold(answers({ mode, template: 'blank' }));

      expect(files['src/space/index.ts']).toContain("layout: { id: 'site', slot: 'site-main' }");
      expect(files['src/space/index.ts']).toContain("permanentUrl: 'demo'");
      // A server reads its data from `src/data/`, never served; a project with no server fetches it from `public/`.
      expect(files[mode === 'server' ? 'src/data/.gitkeep' : 'public/data/.gitkeep']).toBe('');
      expect(files[mode === 'server' ? 'public/data/.gitkeep' : 'src/data/.gitkeep']).toBeUndefined();
      expect(files['public/data/stats.json']).toBeUndefined();
      // The folder, kept for `add plugin` and the server; what it is, `.plitzi/README.md` says.
      expect(Object.keys(files).filter(file => file.startsWith('src/plugins/'))).toEqual(['src/plugins/.gitkeep']);
      // What a server-mode project's plugins import besides code: a client-mode one has `vite/client`.
      expect(Object.keys(files).includes('.plitzi/assets.d.ts')).toBe(mode === 'server');
    }
  });

  /** A complete site to read and change, a file per part — and no tour, no example plugin. */
  it('starts a catalog project from the shop template', () => {
    for (const mode of ['server', 'client'] as const) {
      const files = scaffold(answers({ mode, template: 'catalog' }));

      expect(files['src/space/index.ts']).toContain("permanentUrl: 'demo'");
      expect(files['src/space/pages/product.ts']).toContain("slug: 'products/:slug'");
      const data = mode === 'server' ? 'src/data/products.json' : 'public/data/products.json';
      expect(JSON.parse(files[data])).toHaveProperty('products');
      expect(files['.plitzi/author.ts']).toContain('await projectSpace()');
      expect(Object.keys(files).filter(file => file.startsWith('src/plugins/StatCard'))).toEqual([]);
    }
  });

  // The skill's recipes are TypeScript outside every program of the project: type-checked lint would stop on them.
  it('leaves the agents’ files out of its lint and its formatting', () => {
    const files = scaffold(answers());

    expect(files['eslint.config.mjs']).toContain("ignores: ['.claude', ");
    expect(files['.prettierignore'].split('\n')).toContain('.claude');
    expect(Object.keys(files).some(path => path.startsWith('.claude/skills/plitzi-authoring/recipes/'))).toBe(true);
  });

  it('carries the authoring skill for whatever agent opens the project', () => {
    const files = scaffold(answers());

    expect(files['.claude/skills/plitzi-authoring/SKILL.md']).toContain('---');
    // The version it came from, which `author` compares with the SDK installed and `upgrade` brings it up to.
    expect(files['.claude/skills/plitzi-authoring/SKILL.md']).toMatch(
      /^name: plitzi-authoring\nversion: \d+\.\d+\.\d+$/m
    );
    expect(files['.plitzi/author.ts']).toContain('npx plitzi upgrade');
    // The references the skill links to travel with it, or every link in it points at nothing.
    expect(files['.claude/skills/plitzi-authoring/reference/layouts.md']).toContain('activeOn');
    expect(files['.claude/skills/plitzi-authoring/reference/review-checklist.md']).toBeDefined();
  });

  /** An agent that does not know the CLI hand-writes a plugin, and gets its declaration, registration and build wrong. */
  it('carries the CLI skill too, and points agents at it for plugins', () => {
    const files = scaffold(answers());

    expect(files['.claude/skills/plitzi-cli/SKILL.md']).toContain('name: plitzi-cli');
    expect(files['AGENTS.md']).toContain('.claude/skills/plitzi-cli/SKILL.md');
  });

  // A debugger attaches to the server it runs; a browser project has none — the browser's own tools are its debugger.
  it('offers the server with its inspector open, in server mode only', () => {
    const scriptsOf = (mode: 'server' | 'client'): Record<string, string> =>
      (JSON.parse(scaffold(answers({ mode }))['package.json']) as { scripts: Record<string, string> }).scripts;

    expect(scriptsOf('server')['start:dev-inspect']).toBe(`${scriptsOf('server')['start:dev']} --inspect`);
    expect(scriptsOf('client')).not.toHaveProperty('start:dev-inspect');
  });

  /**
   * Vite binds `localhost`, which is IPv6 here, while everything waiting for a dev server asks 127.0.0.1 — unless `.env`
   * opens it to the network, as a server project's does.
   */
  it('pins the dev server to the address its own tests wait on, unless .env says otherwise', () => {
    const files = scaffold(answers({ mode: 'client' }));

    expect(files['vite.config.ts']).toContain("host: env.HOST || '127.0.0.1'");
    expect(files['vite.config.ts']).toContain(
      'https: { cert: readFileSync(env.TLS_CERT), key: readFileSync(env.TLS_KEY) }'
    );
    expect(files['.env']).toContain('# HOST=0.0.0.0');
    expect(files['.env']).toContain('# TLS_CERT=tmp/tls/cert.pem');
    expect(files['playwright.config.ts']).toContain('127.0.0.1');
  });
});

describe('plitzi create', () => {
  it('writes a project that can be installed and started', async () => {
    await inTemp(async dir => {
      const target = path.join(dir, 'my-site');
      await create(target, { install: false, packageManager: 'npm', mode: 'server', source: 'local' });

      const written = await fs.readdir(target);
      expect(written.sort()).toEqual([
        '.claude',
        // The key its actions sign with, made for it alone.
        '.env',
        // The same settings with no secret in them: committed, for a clone to fill in.
        '.env.example',
        '.gitignore',
        // What the CLI wrote of its machinery, by digest: what `upgrade` replaces a file by.
        '.plitzi',
        '.prettierignore',
        '.prettierrc',
        'AGENTS.md',
        'CLAUDE.md',
        'NOTES.md',
        'README.md',
        'eslint.config.mjs',
        'package.json',
        'playwright.config.ts',
        'public',
        'src',
        'tsconfig.json',
        'visual'
      ]);
      expect((await fs.readdir(path.join(target, 'src'))).sort()).toEqual([
        // The space's server actions: one a file, as they grow.
        'actions',
        // The server's adapters to a backend, handed over in serverOptions: self-hosted only, watched by `start:dev`.
        'adapters',
        // What the server does besides serving the space.
        'config',
        // The project's own data, read by its server and never served.
        'data',
        // The project's own server code, there from the start so `start:dev` can watch it.
        'functions',
        // The entry point: the CLI's, in src/ where an entry point is looked for.
        'main.ts',
        'plugins',
        // The space, as it grows: its index.ts assembles the rest.
        'space'
      ]);
      expect(await fs.readFile(path.join(target, '.env'), 'utf-8')).toMatch(/^PLITZI_SIGNING_SECRET=[0-9a-f]{64}$/m);
      // The example names it and holds no secret.
      expect(await fs.readFile(path.join(target, '.env.example'), 'utf-8')).toMatch(/^PLITZI_SIGNING_SECRET=$/m);
      // What the files were written for, before any lockfile says it.
      expect(JSON.parse(await fs.readFile(path.join(target, '.plitzi/scaffold.json'), 'utf-8'))).toMatchObject({
        packageManager: 'npm'
      });
    });
  });

  it('says with --dry-run what it would write and run, and writes nothing', async () => {
    await inTemp(async dir => {
      const target = path.join(dir, 'my-site');
      const said: string[] = [];
      vi.spyOn(console, 'log').mockImplementation((line: unknown) => said.push(String(line)));
      await create(target, { packageManager: 'npm', mode: 'server', source: 'local', dryRun: true });
      vi.restoreAllMocks();

      const out = said.join('\n');
      expect(out).toContain('+ src/main.ts');
      expect(out).toContain('+ .plitzi/README.md');
      expect(out).toContain('+ .claude/skills/plitzi-authoring/');
      expect(out).toContain('run npm install');
      await expect(fs.access(target)).rejects.toThrow();
    });
  });

  /** The whole reason a key goes in a file of its own: the file it goes in is the one git is told to skip. */
  it('puts a cloud key in .env, and .env in .gitignore', async () => {
    await inTemp(async dir => {
      await create(dir, {
        packageManager: 'npm',
        mode: 'server',
        source: 'cloud',
        key: 'host_key_123',
        install: false,
        force: true
      });

      expect(await fs.readFile(path.join(dir, '.env'), 'utf-8')).toContain('PLITZI_HOST_KEY=host_key_123');
      expect(await fs.readFile(path.join(dir, '.env.example'), 'utf-8')).toMatch(/^PLITZI_HOST_KEY=$/m);
      expect(await fs.readFile(path.join(dir, '.gitignore'), 'utf-8')).toContain('.env');
      expect(await fs.readFile(path.join(dir, 'src', 'main.ts'), 'utf-8')).not.toContain('host_key_123');
    });
  });

  /** Somebody's existing work is not a directory to write ten files into on the strength of a typo'd path. */
  it('refuses a directory that is not empty', async () => {
    await inTemp(async dir => {
      await fs.writeFile(path.join(dir, 'something.txt'), 'mine');
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await create(dir, { install: false });

      expect(error).toHaveBeenCalled();
      expect(process.exitCode).toBe(1);
      await expect(fs.readFile(path.join(dir, 'package.json'), 'utf-8')).rejects.toThrow();

      error.mockRestore();
      process.exitCode = 0;
    });
  });

  /**
   * An agent runs this with nobody at its terminal, and used to get a project built around choices nobody made — the
   * package manager of whatever invoked it, a Node tier, the space in the repo. The choices are the person's, so with
   * nobody to ask it stops, writes nothing, and says exactly what to ask them.
   */
  it('refuses to choose for the person when nobody is at the terminal, and says what to ask them', async () => {
    await inTemp(async dir => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await create(dir, { install: false, mode: 'client' });

      const said = error.mock.calls.flat().join('\n');
      expect(said).toContain('If you are an AI agent: ask the user');
      expect(said).toContain('--package-manager npm | yarn | pnpm');
      expect(said).toContain('--source local | cloud');
      expect(said).not.toContain('--mode server | client');
      // It used to end with "or with --yes to take the defaults", and an agent took that exit instead of asking.
      expect(said).not.toContain('--yes');
      expect(process.exitCode).toBe(1);
      expect(await fs.readdir(dir)).toEqual([]);

      error.mockRestore();
      process.exitCode = 0;
    });
  });

  // A space read from Plitzi already is what it is: a template there would be ignored, so it is refused instead.
  it('refuses a template for a space that does not live in the project', async () => {
    await inTemp(async dir => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await create(dir, {
        install: false,
        packageManager: 'npm',
        mode: 'server',
        source: 'cloud',
        key: 'k',
        template: 'blank'
      });

      expect(error.mock.calls.flat().join('\n')).toContain(
        '--template is what a space written in the project starts as'
      );
      expect(process.exitCode).toBe(1);
      expect(await fs.readdir(dir)).toEqual([]);

      error.mockRestore();
      process.exitCode = 0;
    });
  });

  it('does not let --yes answer for a person who is not there', async () => {
    await inTemp(async dir => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await create(dir, { install: false, yes: true });

      expect(error.mock.calls.flat().join('\n')).toContain('--mode server | client');
      expect(process.exitCode).toBe(1);
      expect(await fs.readdir(dir)).toEqual([]);

      error.mockRestore();
      process.exitCode = 0;
    });
  });

  it('asks for the cloud key instead of failing over an empty one when nobody is at the terminal', async () => {
    await inTemp(async dir => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

      await create(dir, { install: false, packageManager: 'npm', mode: 'client', source: 'cloud' });

      const said = error.mock.calls.flat().join('\n');
      expect(said).toContain('--key <key>');
      expect(said).toContain('public render key');
      expect(await fs.readdir(dir)).toEqual([]);

      error.mockRestore();
      process.exitCode = 0;
    });
  });

  it('takes the defaults for what was not passed when a person at the terminal says --yes', async () => {
    await inTemp(async dir => {
      await atTerminal(() => create(dir, { install: false, yes: true, packageManager: 'pnpm' }));

      const manifest = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf-8')) as {
        dependencies: Record<string, string>;
      };
      // server + local: the Node tier's server package, and the space in the project.
      expect(manifest.dependencies).toHaveProperty('@plitzi/sdk-server');
      expect(await fs.readFile(path.join(dir, 'src', 'space', 'index.ts'), 'utf-8')).toContain('SpaceSpec');
      expect(await fs.readFile(path.join(dir, 'README.md'), 'utf-8')).toContain('pnpm');
    });
  });
});
