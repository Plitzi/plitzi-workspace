/**
 * What only an author running on Node can do: read the project's own files. A separate entry, so the package's main
 * one stays what it is — data and functions over data, for a browser as much as a build script.
 *
 * ```ts
 * import { pagesIn, svgFile, svgFiles } from '@plitzi/sdk-authoring/node';
 *
 * const pages = await pagesIn(new URL('./pages/', import.meta.url));   // every page of the folder, by being there
 * const logos = svgFiles(new URL('./logos/', import.meta.url));   // { stripe: '<svg…>', shopify: '<svg…>' }
 * svg(logos.stripe, { label: 'Stripe' });
 * svg(svgFile(new URL('./icons/arrow.svg', import.meta.url)));
 *
 * authorSpace(space, { data: publicData(new URL('../public/', import.meta.url)) });   // bindings held to the files
 * authorSpace(space, { serverData: projectData(new URL('./data/', import.meta.url)) }); // …and read on the server only
 * authorSpace(space, await projectAuthoring());                                          // all of a CLI project's
 * await authorProjectSpace();                                       // …and its own space, `src/space/index.ts`
 * ```
 */
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { FUNCTION_ROUTES_PREFIX } from '@plitzi/sdk-shared/actions';
import { isRecord } from '@plitzi/sdk-shared/helpers';
import {
  assertProjectLayout,
  DATA_DIR,
  PLUGIN_DECLARATION_FILE,
  PLUGIN_MANIFEST_FILE,
  PLUGINS_DIR,
  PROJECT_DATA_PREFIX,
  PUBLIC_DIR,
  SPACE_ENTRY,
  VENDOR_PLUGINS_DIR,
  checkProjectRoot,
  projectModule,
  projectRoot
} from '@plitzi/sdk-shared/project';
import { pageModulesIn } from '@plitzi/sdk-shared/project/pages';

import { authorSpace } from './index';
import { previewOfProcess, withPreview } from './preview';
import { compactSvg } from './svg/compactSvg';

import type { AuthoredSpace, PageSpec, PluginDeclarationData, SpaceSpec } from './schema/types';
import type { ActionEntry } from '@plitzi/sdk-shared';

const pathOf = (where: string | URL): string => (where instanceof URL ? fileURLToPath(where) : where);

/** One SVG file, compacted (`compactSvg`) — what `svg()` takes. Refused, with its path, when it is not an SVG. */
export const svgFile = (file: string | URL): string => {
  const at = pathOf(file);
  const markup = compactSvg(readFileSync(at, 'utf-8'));
  if (!/^<svg[\s>]/i.test(markup)) {
    throw new Error(`${at} is not an SVG: it does not start with <svg> once its prolog and comments are taken out.`);
  }

  return markup;
};

/**
 * Every `.svg` in a folder, by its name without the extension — a set of logos or icons kept as files rather than as
 * strings in the space's source, where they were most of its bytes and nothing an author reads.
 */
export const svgFiles = (folder: string | URL): Record<string, string> => {
  const at = pathOf(folder);

  return Object.fromEntries(
    readdirSync(at)
      .filter(name => name.toLowerCase().endsWith('.svg'))
      .sort()
      .map(name => [path.basename(name, path.extname(name)), svgFile(path.join(at, name))])
  );
};

/** A JSON file under `prefix`, read once from the same path inside `folder`; `undefined` for anything else. */
const fileReader = (folder: string | URL, prefix: string): ((query: string) => unknown) => {
  const root = path.resolve(pathOf(folder));
  const read = new Map<string, unknown>();

  return query => {
    if (!query.startsWith(prefix) || query.startsWith('//') || query.includes('{{')) {
      return undefined;
    }

    const file = path.resolve(root, `.${query.split(/[?#]/)[0].slice(prefix.length - 1)}`);
    if (!file.startsWith(`${root}${path.sep}`)) {
      return undefined;
    }

    if (!read.has(file)) {
      let value: unknown;
      try {
        value = JSON.parse(readFileSync(file, 'utf-8'));
      } catch {
        value = undefined;
      }

      read.set(file, value);
    }

    return read.get(file);
  };
};

/**
 * What a provider's `query` answers when it is a JSON file the project serves — `/data/plans.json` read from `public/` —
 * for `authorSpace`'s `data`: every binding onto that provider is then held to the file. Anything else — another site,
 * a path with `{{tokens}}`, one that climbs out of the folder, a file that is not there or not JSON — is `undefined`,
 * and left unchecked. Each file is read once.
 */
export const publicData = (folder: string | URL): ((query: string) => unknown) => fileReader(folder, '/');

/** The addresses a server answers itself, with no file behind them: the platform's own, its plugins' and functions'. */
const ANSWERED_PREFIXES = ['/_plitzi/', '/sdk-plugins/', `${FUNCTION_ROUTES_PREFIX}/`];

/**
 * Whether a folder — a project's `public/` — holds the file an address of the site names, for `authorSpace`'s
 * `siteFile`. Its name to the letter, as the Linux a site is deployed on reads it: macOS finds `Logo.png` by
 * `logo.png`, and the picture was missing only once deployed. `undefined` for what is no file of the site: another
 * site's address, one with `{{tokens}}`, one that names no file, or one the server answers itself.
 */
export const publicFiles = (folder: string | URL): ((address: string) => boolean | undefined) => {
  const root = path.resolve(pathOf(folder));

  return address => {
    const [asked] = address.split(/[?#]/);
    const ownFile = asked.startsWith('/') && !asked.startsWith('//') && path.posix.extname(asked) !== '';
    if (!ownFile || address.includes('{{') || ANSWERED_PREFIXES.some(prefix => asked.startsWith(prefix))) {
      return undefined;
    }

    let segments: string[];
    try {
      segments = decodeURIComponent(asked).split('/').filter(Boolean);
    } catch {
      return false;
    }

    let at = root;
    for (const segment of segments) {
      if (!existsSync(at) || !statSync(at).isDirectory() || !readdirSync(at).includes(segment)) {
        return false;
      }

      at = path.join(at, segment);
    }

    return true;
  };
};

/**
 * What a provider's `/data/<file>` query answers from the project's own data — `src/data/`, which its server reads and
 * never serves (`dataDir`) — for `authorSpace`'s `serverData`: bindings are held to the file, and a provider reading
 * one from the browser is refused.
 */
export const projectData = (folder: string | URL): ((query: string) => unknown) =>
  fileReader(folder, PROJECT_DATA_PREFIX);

/** A plugin of the project's own: the folder it is in — the name a space imports its declaration by — and what it declares. */
export interface PluginFolder {
  /** The folder's name under the plugins folder: `StatCard`. */
  name: string;
  declaration: PluginDeclarationData;
}

/**
 * Every plugin under `folder` — `src/plugins/<Name>/declaration.ts`, its default export — with the folder it is in.
 * Found by folder, as the server finds the plugins themselves, so a plugin is declared by being there and no list can
 * forget one. A folder without the file is a component and nothing else; one whose default export is not a declaration
 * is refused, naming the file. In folder order, so the same folders always author the same space.
 */
export const pluginFolders = async (folder: string | URL): Promise<PluginFolder[]> => {
  const root = pathOf(folder);
  const names = existsSync(root)
    ? readdirSync(root, { withFileTypes: true })
        .filter(entry => entry.isDirectory() && existsSync(path.join(root, entry.name, PLUGIN_DECLARATION_FILE)))
        .map(entry => entry.name)
        .sort()
    : [];

  return Promise.all(
    names.map(async name => {
      const file = path.join(root, name, PLUGIN_DECLARATION_FILE);
      const loaded = await importProjectModule(file, root);
      const declaration: unknown =
        typeof loaded === 'object' && loaded !== null && 'default' in loaded ? loaded.default : undefined;
      if (
        typeof declaration !== 'object' ||
        declaration === null ||
        !('type' in declaration) ||
        typeof declaration.type !== 'string'
      ) {
        throw new Error(`${file} exports no declaration by default: \`export default { type: '…', … }\`.`);
      }

      // A record with its `type`: `authorSpace` checks every other field, and says which is wrong.
      return { name, declaration: declaration as PluginDeclarationData };
    })
  );
};

/** What a page module's default export must at least be: a page — its name, slug and body — or a list of them. */
const isPage = (value: unknown): value is PageSpec =>
  isRecord(value) && typeof value.name === 'string' && typeof value.slug === 'string' && Array.isArray(value.body);

/**
 * Every page under `folder` — each module in it (`pets.ts`) and each folder's `index.ts` (`home/index.ts`), by its
 * default export: a page, or the list of a page family (`pageFamily`, a page per record). Found by folder, as the
 * plugins are, so a page is part of the space by being there: no list in the entry to forget one, nor one line that
 * every new page writes. The CLI follows its imports through the same folder (`plitzi space overview`, the lint's
 * unused files), so a page there is never taken for a stray file.
 *
 * In path order, but the home page first — the first page is the space's default unless one says `isDefault`. A module
 * there that exports no page by default is refused, naming it: a helper belongs in a page's own folder, or beside it.
 *
 * ```ts
 * const pages = await pagesIn(new URL('./pages/', import.meta.url));
 * export const space: SpaceSpec = { …, pages: [...pages, notFound] };
 * ```
 */
export const pagesIn = async (folder: string | URL): Promise<PageSpec[]> => {
  const root = pathOf(folder);
  const modules = await Promise.all(
    pageModulesIn(root).map(async file => {
      const loaded = await importProjectModule(file, root);
      const exported: unknown = isRecord(loaded) ? loaded.default : undefined;
      const pages: unknown[] = Array.isArray(exported) ? exported : [exported];
      if (pages.length === 0 || !pages.every(isPage)) {
        throw new Error(
          `${file} exports no page by default: \`export default page\` (a PageSpec, or a page family's list). A module that is no page goes in a page's own folder.`
        );
      }

      // Each held to what a page is made of: `authorSpace` holds every other field, and says which is wrong.
      return pages;
    })
  );
  const pages = modules.flat();
  const home = pages.findIndex(page => page.isDefault === true);
  const first = home === -1 ? pages.findIndex(page => page.slug === '') : home;

  return first <= 0 ? pages : [pages[first], ...pages.filter((_, index) => index !== first)];
};

/** A server action as `defineAction` and `taskAction` make one: its id, and the document the server runs. */
const isActionEntry = (value: unknown): value is ActionEntry =>
  isRecord(value) && typeof value.id === 'string' && isRecord(value.document);

/** A file of a folder of actions: a module at its top, never its `index` (the list itself), a test or a declaration. */
const ACTION_MODULE = /^(?!index\.)[^.].*\.(ts|js|mjs)$/;
const NOT_AN_ACTION = /\.(test|spec)\.(ts|js|mjs)$|\.d\.ts$/;

/**
 * Every server action of a folder — a project's `src/actions/` — a domain a file, read by what each exports: an action
 * (`defineAction`, `taskAction`) or a list of them, by any name. Nothing lists them: a run's agents all appended to one
 * `actions/index.ts`, and its conflicts and integration tasks were that list. The folder's `index` is where this is
 * called from, and is not read. One action exported twice (on its own and in its file's list) counts once; two of one id
 * are refused, naming both files.
 */
export const actionsIn = async (folder: string | URL): Promise<ActionEntry[]> => {
  const root = pathOf(folder);
  if (!existsSync(root)) {
    return [];
  }

  const files = readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isFile() && ACTION_MODULE.test(entry.name) && !NOT_AN_ACTION.test(entry.name))
    .map(entry => path.join(root, entry.name))
    .sort();
  const actions: ActionEntry[] = [];
  const fileOf = new Map<string, string>();
  for (const file of files) {
    const loaded = await importProjectModule(file, root);
    const exported = isRecord(loaded) ? Object.values(loaded) : [];
    for (const value of exported
      .flatMap((each): unknown[] => (Array.isArray(each) ? each : [each]))
      .filter(isActionEntry)) {
      if (actions.includes(value)) {
        continue;
      }

      const before = fileOf.get(value.id);
      if (before !== undefined) {
        throw new Error(
          `The action ${value.id} is defined twice: in ${path.relative(root, before)} and in ${path.relative(root, file)} — one file defines it`
        );
      }

      fileOf.set(value.id, file);
      actions.push(value);
    }
  }

  return actions;
};

/** The declaration of every plugin under `folder`, for `authorSpace`'s `plugins`: what each fires, answers and reads. */
export const pluginDeclarations = async (folder: string | URL): Promise<PluginDeclarationData[]> =>
  (await pluginFolders(folder)).map(({ declaration }) => declaration);

/** The manifest of a plugin run as it was built, read; nothing when it cannot be — the layout check says why first. */
const manifestOf = (file: string): Record<string, unknown> => {
  try {
    const manifest: unknown = JSON.parse(readFileSync(file, 'utf-8'));

    return isRecord(manifest) ? manifest : {};
  } catch {
    return {};
  }
};

/**
 * The element types of the plugins a project runs as they were built (`vendor/plugins/<type>/`, a project made from a
 * space): each folder's type and every element its manifest provides (`pluginSchema`). None in most projects.
 */
const builtPluginTypes = (folder: string): string[] =>
  existsSync(folder)
    ? readdirSync(folder, { withFileTypes: true })
        .filter(entry => entry.isDirectory())
        .sort((a, b) => a.name.localeCompare(b.name))
        .flatMap(entry => {
          const { pluginSchema } = manifestOf(path.join(folder, entry.name, PLUGIN_MANIFEST_FILE));

          return [entry.name, ...(isRecord(pluginSchema) ? Object.keys(pluginSchema) : [])];
        })
    : [];

/**
 * The stylesheets of the plugins under `folder` — every `.css` in a plugin's folder, at any depth — as their text, for
 * `authorSpace`'s `stylesheets`: the tokens a plugin's own CSS reads are tokens the space uses.
 */
export const pluginStylesheets = (folder: string): string[] => {
  if (!existsSync(folder)) {
    return [];
  }

  const files = readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => path.join(entry.parentPath, entry.name))
    .sort();
  const own = files.filter(file => file.endsWith('.css'));
  // And the stylesheets its code imports from elsewhere — a package's (`import '@vizzele/css'`), a shared one: what the
  // page loads with the plugin. A run's 26 tokens a package stylesheet read were "unused", and its finish refused.
  const imported = files
    .filter(file => /\.[cm]?[jt]sx?$/.test(file) && !/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(file))
    .flatMap(file => importedStylesheets(file))
    .filter(file => !own.includes(file));

  return [...new Set([...own, ...imported])].map(file => readFileSync(file, 'utf-8'));
};

/** A side-effect import's specifier: `import '@vizzele/css'`, `import '../styles/bridge.css'`. */
const SIDE_EFFECT_IMPORT = /^\s*import\s+['"]([^'"]+)['"]\s*;?/gm;

/**
 * The stylesheets `file` imports for their effect, resolved as Node resolves them from it: a `.css` it names, or a
 * package's — its `style` field, when what it exports is no stylesheet. One that does not resolve is not read.
 */
const importedStylesheets = (file: string): string[] => {
  const from = createRequire(file);
  const text = readFileSync(file, 'utf-8');

  return [...text.matchAll(SIDE_EFFECT_IMPORT)].flatMap(([, specifier = '']) => {
    const resolved = (() => {
      try {
        return from.resolve(specifier);
      } catch {
        return undefined;
      }
    })();
    if (resolved?.endsWith('.css')) {
      return [resolved];
    }

    if (specifier.startsWith('.') || specifier.startsWith('/')) {
      return [];
    }

    // A package named whole: its stylesheet as its own `package.json` says it.
    const name = specifier.startsWith('@')
      ? specifier.split('/').slice(0, 2).join('/')
      : (specifier.split('/')[0] ?? '');
    try {
      const manifest = from.resolve(`${name}/package.json`);
      const declared: unknown = JSON.parse(readFileSync(manifest, 'utf-8'));
      const style = isRecord(declared) && typeof declared.style === 'string' ? declared.style : undefined;
      const sheet = style === undefined ? undefined : path.join(path.dirname(manifest), style);

      return sheet !== undefined && existsSync(sheet) ? [sheet] : [];
    } catch {
      return [];
    }
  });
};

/** What a project `@plitzi/cli` writes checks its space against: the part of `authorSpace`'s options its files say. */
export type ProjectAuthoring = {
  plugins: PluginDeclarationData[];
  pluginTypes: string[];
  stylesheets: string[];
  serverData?: (query: string) => unknown;
  data: (query: string) => unknown;
  siteFile: (address: string) => boolean | undefined;
};

/**
 * What `authorSpace` checks the space of a project `@plitzi/cli` writes against, read from the project the process runs
 * — so its server, `npm run author` and the CLI's checks hold the space to the same thing:
 *
 * - `plugins`: every plugin folder's declaration (`src/plugins/<Name>/declaration.ts`, `pluginDeclarations`);
 * - `pluginTypes`: the element types of the plugins it runs as they were built (`vendor/plugins/`);
 * - `stylesheets`: its plugins' own CSS, every `.css` under `src/plugins/`, for the tokens they read;
 * - `serverData`: the project's own data, which only its server reads (`src/data/`, `projectData`) — a server-mode
 *   project's; one with no server has no such folder, and its providers read `public/data/` from the browser;
 * - `data`: the JSON files it serves (`public/`, `publicData`);
 * - `siteFile`: whether it serves the file an address names (`public/`, `publicFiles`).
 *
 * A folder the project does not have is nothing to check against. The project is the working directory — its scripts
 * run there, `npm start` and `npm run author` alike — and a process started anywhere else is refused, saying what is
 * missing (`projectRoot` of `@plitzi/sdk-shared/project`, the check its server makes too). So is a project laid out
 * where nothing reads it — a plugin folder with no `index.ts`, code in `src/plugin/`, `.env` in `src/` — every error at
 * once (`assertProjectLayout` of `@plitzi/sdk-shared/project`, what its server and `plitzi doctor` say too).
 *
 * ```ts
 * authorSpace(space, await projectAuthoring());
 * ```
 */
export const projectAuthoring = async (): Promise<ProjectAuthoring> => projectAuthoringAt(projectRoot());

/**
 * `projectAuthoring` of the project at `root`, held to the same check: for a tool that works on a project from another
 * folder — the CLI, run anywhere inside one. A project's own code calls `projectAuthoring()`.
 */
export const projectAuthoringAt = async (root: string): Promise<ProjectAuthoring> => {
  const at = checkProjectRoot(root);
  // Its warnings are the server's and the doctor's to say: a tool reading the space answers in its own words, or JSON.
  assertProjectLayout(at, { space: 'local' });
  const serverData = path.join(at, DATA_DIR);

  return {
    plugins: await pluginDeclarations(path.join(at, PLUGINS_DIR)),
    pluginTypes: builtPluginTypes(path.join(at, VENDOR_PLUGINS_DIR)),
    stylesheets: pluginStylesheets(path.join(at, PLUGINS_DIR)),
    ...(existsSync(serverData) ? { serverData: projectData(serverData) } : {}),
    data: publicData(path.join(at, PUBLIC_DIR)),
    siteFile: publicFiles(path.join(at, PUBLIC_DIR))
  };
};

/** A project whose space module (`src/space/index.ts`) exports no space: its message says what to export. */
export class ProjectSpaceError extends Error {
  constructor(module: string) {
    super(
      `${module} exports no \`space\`: the space's declaration, \`export const space: SpaceSpec = { name, permanentUrl, pages, … }\` — what the server, \`npm run author\` and the CLI's checks read.`
    );
    this.name = 'ProjectSpaceError';
  }
}

// A bundler renames a class it inlines, and a process that ends on the error prints the constructor's name beside its own.
Object.defineProperty(ProjectSpaceError, 'name', { value: 'ProjectSpaceError' });

/**
 * A module of the project that did not load — a file that does not parse, an import of nothing, a module that throws
 * as it runs — said at the first of the project's own files it points at: `src/space/hero.ts:139: Expected ','…`. The
 * server, `npm run author` and the CLI each say it in those words, never as a stack.
 */
export class ProjectModuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProjectModuleError';
  }
}

Object.defineProperty(ProjectModuleError, 'name', { value: 'ProjectModuleError' });

/**
 * A line of an error's message that is itself the problem, at its place: what a bundler's transform says under its
 * summary — `Transform failed with 1 error:` then `/work/shop/src/space/hero.ts:139:12: ERROR: Expected ","` (esbuild,
 * so tsx and vitest).
 */
const LOCATED_LINE = /^(\/[^\s:()]+\.(?:tsx?|m?js|json)):(\d+)(?::\d+)?:\s*(?:ERROR:\s*)?(.+)$/;

/** A path as it is on disk, links resolved — or as given, for one that is not there. */
const realOf = (file: string): string => {
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
};

/** Where in the project's own files an error points first, and what it says: a module that did not load, located. */
export const moduleProblem = (error: unknown, root: string): string => {
  // The root as given and as it is on disk: a temporary folder on macOS is `/var/…` to one and `/private/var/…` to the
  // other, and an error names whichever its loader read.
  const roots = [root, realOf(root)];
  const ownFile = (file: string): boolean =>
    [file, realOf(file)].some(each => roots.some(at => each.startsWith(at))) && !file.includes('/node_modules/');
  if (error instanceof Error) {
    const located = error.message
      .split('\n')
      .map(line => LOCATED_LINE.exec(line.trim()))
      .find(match => match !== null && ownFile(match[1]));
    if (located) {
      return `${path.relative(process.cwd(), located[1])}:${located[2]}: ${located[3]}`;
    }
  }

  const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
  const stack = error instanceof Error ? (error.stack ?? '') : '';
  const frame = stack
    .split('\n')
    .map(line => /(?:file:\/\/)?(\/[^\s:()]+\.(?:tsx?|m?js|json)):(\d+)/.exec(line))
    .find(match => match !== null && ownFile(match[1]));
  const at = frame ? `${path.relative(process.cwd(), frame[1])}:${frame[2]}` : undefined;

  return at ? `${at}: ${message}` : message;
};

/**
 * A project's module imported: a refusal of authoring's thrown as the module ran (a factory given what it refuses) is
 * said as it is; anything else is the module not loading, located (`ProjectModuleError`).
 */
const importProjectModule = async (file: string, root: string): Promise<unknown> => {
  try {
    const loaded: unknown = await import(pathToFileURL(file).href);

    return loaded;
  } catch (error) {
    if (error instanceof Error && (error.name === 'AuthoringError' || error.name === 'SpaceRefusedError')) {
      throw error;
    }

    throw new ProjectModuleError(moduleProblem(error, root));
  }
};

/**
 * What the module exports as `space`, taken as a declaration when it has the shape of one. `authorSpace` checks the
 * rest of it, field by field, and says what is wrong — so this only has to tell a space from anything else.
 */
const isSpaceSpec = (value: unknown): value is SpaceSpec =>
  isRecord(value) &&
  typeof value.name === 'string' &&
  typeof value.permanentUrl === 'string' &&
  Array.isArray(value.pages);

/** The space a project declares in `src/space/`, with what it is checked against (`projectAuthoring`). */
export type ProjectSpaceSource = { space: SpaceSpec; authoring: ProjectAuthoring };

/** The names a project's icon is found by, the first there winning: a vector first, then a picture, then the classic. */
const ICON_NAMES = ['favicon.svg', 'favicon.png', 'favicon.ico'];

/**
 * The icon a project keeps, by its name, for a space that names none (`settings.favicon`): in `public/assets/` first —
 * served by a project's own server, and put on the space's CDN by `plitzi space push` — else in `public/`, which only a
 * project's own server serves (push says so). As the page names it: `/assets/favicon.svg`, `/favicon.svg`.
 */
export const projectIcon = (root: string): string | undefined => {
  for (const folder of ['assets', '']) {
    const name = ICON_NAMES.find(file => existsSync(path.join(root, PUBLIC_DIR, folder, file)));
    if (name) {
      return `/${folder ? `${folder}/` : ''}${name}`;
    }
  }

  return undefined;
};

/** The space with the project's icon when it names none of its own: one it names is never replaced. */
const withProjectIcon = (space: SpaceSpec, root: string): SpaceSpec => {
  const icon = space.settings?.favicon === undefined ? projectIcon(root) : undefined;

  return icon === undefined ? space : { ...space, settings: { ...space.settings, favicon: icon } };
};

/**
 * `projectSpace` of the project at `root`, held to the same checks: for a tool that works on a project from another
 * folder — the CLI, run anywhere inside one. A project's own code calls `projectSpace()` or `authorProjectSpace()`.
 */
export const projectSpaceAt = async (root: string): Promise<ProjectSpaceSource> => {
  // First, as the server holds it: a space folder with no `index.ts` is said as that, every error of the layout with
  // it, rather than as a module Node cannot find.
  const authoring = await projectAuthoringAt(root);
  // Compiled when the process runs what `build` emitted (`node dist/main.js`), which carries no TypeScript.
  const module = await importProjectModule(projectModule(root, SPACE_ENTRY, process.argv[1]), root);
  const space = isRecord(module) ? module.space : undefined;
  if (!isSpaceSpec(space)) {
    throw new ProjectSpaceError(SPACE_ENTRY);
  }

  return { space: withProjectIcon(space, root), authoring };
};

/**
 * The space of the project this process runs — `src/space/index.ts`'s `space` — with what it is checked against, once
 * the project's root and layout are (`projectAuthoring`). Imported only then, so a factory that refuses what it is
 * given as the space's files load is said like the rest — the message, not a stack. A module that exports no space is
 * refused, saying what to export (`ProjectSpaceError`).
 */
export const projectSpace = async (): Promise<ProjectSpaceSource> => {
  const { space, authoring } = await projectSpaceAt(projectRoot());
  // An element drawn alone, when the process was started for it (`PREVIEW_FILE_ENV`): a page of its own beside the rest
  // — here, so the server's first authoring and its re-authoring on a save (`.plitzi/author.ts`) both draw it.
  const preview = previewOfProcess();

  return {
    space: preview
      ? withPreview(space, preview, [...authoring.plugins.map(plugin => plugin.type), ...authoring.pluginTypes])
      : space,
    authoring
  };
};

/**
 * The project's space, authored: what a project's server serves — `serveProject({ space: authorProjectSpace })` — and
 * its visual tests read. `projectSpace`, then `authorSpace` with what it is checked against.
 */
export const authorProjectSpace = async (): Promise<AuthoredSpace> => {
  const { space, authoring } = await projectSpace();

  return authorSpace(space, authoring);
};

export { compactSvg } from './svg/compactSvg';
export { authorIsolated } from './isolated';
export type { IsolatedAuthoring, IsolatedOptions } from './isolated';
