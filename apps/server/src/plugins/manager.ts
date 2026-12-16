import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

import { writeFileAtomic } from '@plitzi/sdk-kernel/files';
import { serverLog } from '@plitzi/sdk-kernel/log';

import { compilePlugin } from './compile';
import { copyPlugin, copyPluginStylesheet } from './copy';
import { detectAction, isComponentSource } from './detect';
import { assertPluginSources } from './validate';

import type { PluginEntry, PluginSource } from '@plitzi/sdk-shared';

const META_FILE = 'meta.json';
const DEFAULT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
// Under `tmp/`, where a project keeps everything it writes for itself: never committed, rebuilt when missing.
const DEFAULT_CACHE_DIR = 'tmp/.sdk-plugins';

/** How long a rebuild of vanished bundles waits, once none is pending, for another of the same render to be noticed. */
const RESTORE_SETTLE_MS = 100;

type RestoreEpisode = {
  started: number;
  pending: Set<string>;
  rebuilt: number;
  failed: string[];
  closing?: ReturnType<typeof setTimeout>;
};

/** `digest`: the content of `inputs` when the bundle was built — see {@link PluginManager.contentChanged}. */
type Meta = { compiledAt: number; version?: string; inputs?: string[]; digest?: string };

type CacheEntry = { compiledAt: number; entry: PluginEntry; inputs?: string[]; checkedAt?: number };

/** One hash over every input's path and content — a file gone counts as changed, like a file edited. */
const digestOf = async (files: readonly string[]): Promise<string> => {
  const hash = createHash('sha256');
  for (const file of [...files].sort()) {
    hash.update(file);
    hash.update('\0');
    hash.update(await fs.readFile(file).catch(() => Buffer.from('\0missing')));
  }

  return hash.digest('hex');
};

/**
 * Whether a key is this plugin — every version of it, or with `version` that one release — counting the sources a
 * render named under it (`name@1.0.0+<identity>`, see {@link PluginManager.ensure}).
 */
const isKeyOf = (key: string, name: string, version?: string): boolean => {
  if (version) {
    return key === `${name}@${version}` || key.startsWith(`${name}@${version}+`);
  }

  return key === name || key.startsWith(`${name}@`);
};

/**
 * How often a dev server re-asks whether a cached plugin is still current.
 *
 * The check is a handful of `stat`s and this runs on every render, so it is throttled rather than free — a second is
 * far below what anybody notices between saving a file and reloading a page, and far above per-request.
 */
const STALE_CHECK_MS = 1_000;

export class PluginManager {
  readonly urlPrefix = '/sdk-plugins';
  readonly outputDir: string;

  private readonly plugins: Record<string, PluginSource>;
  private readonly ttlMs: number;
  private readonly mem = new Map<string, CacheEntry>();
  private readonly inflight = new Map<string, Promise<PluginEntry | null>>();
  private readonly failed = new Set<string>();
  /** Maps base plugin name → most recently registered effective key (may include @version) */
  private readonly nameIndex = new Map<string, string>();
  private readonly devMode: boolean = false;
  /** Who is told what each built plugin was built from — a dev server's watcher (`watchPluginSources`). */
  private readonly sourceListeners = new Set<(key: string, inputs: readonly string[]) => void>();
  /** The bundles being built again because they vanished from disk under this server — see `restore`. */
  private restoring?: RestoreEpisode;

  constructor(plugins: Record<string, PluginSource>, cacheDir?: string, ttlMs?: number, devMode: boolean = false) {
    assertPluginSources(plugins);
    this.plugins = plugins;
    this.outputDir = path.resolve(process.cwd(), cacheDir ?? DEFAULT_CACHE_DIR);
    this.ttlMs = ttlMs ?? DEFAULT_TTL_MS;
    this.devMode = devMode;
    for (const key of Object.keys(plugins)) {
      const baseName = key.replace(/@[^@]*$/, '');
      this.nameIndex.set(baseName, key);
    }
  }

  /**
   * Tells `listener` the files every built plugin was built from — those built so far, at once, and each one built or
   * found built from now on. Only a compiled plugin has any: a copied or downloaded one is not this server's source.
   */
  onSources(listener: (key: string, inputs: readonly string[]) => void): () => void {
    this.sourceListeners.add(listener);
    this.mem.forEach((cached, key) => {
      if (cached.inputs?.length) {
        listener(key, cached.inputs);
      }
    });

    return () => {
      this.sourceListeners.delete(listener);
    };
  }

  /**
   * Builds a plugin again because its source changed — and again after a build that failed, which `prepare` otherwise
   * never retries: the edit that fixes a syntax error is exactly the one a dev server must not ignore.
   */
  async rebuild(name: string): Promise<PluginEntry | null> {
    const key = this.resolveKey(name) ?? name;
    this.mem.delete(key);
    this.failed.delete(key);

    return this.prepare(key);
  }

  private remember(key: string, cached: CacheEntry): void {
    this.mem.set(key, cached);
    const { inputs } = cached;
    if (inputs?.length) {
      this.sourceListeners.forEach(listener => {
        listener(key, inputs);
      });
    }
  }

  hasPlugin(name: string): boolean {
    return this.resolveKey(name) !== null;
  }

  /**
   * A plugin no longer there — its folder removed under a dev server: never built again, nothing of it remembered. A run's
   * preview logged "build failed … Could not resolve" for a plugin a task had deleted, build after build.
   */
  unregister(name: string): void {
    const base = name.replace(/@[^@]*$/, '');
    for (const key of Object.keys(this.plugins).filter(each => each.replace(/@[^@]*$/, '') === base)) {
      Reflect.deleteProperty(this.plugins, key);
    }

    this.forget(base);
  }

  register(name: string, source: PluginSource): void {
    this.plugins[name] = source;
    this.mem.delete(name);
    this.failed.delete(name);
    // Index by base name so callers can resolve without knowing the version
    const baseName = name.replace(/@[^@]*$/, '');
    this.nameIndex.set(baseName, name);
  }

  /**
   * Keeps a source a render names, and returns the key to pass to getEntries(): `name@version+<identity>`, or
   * `name@<identity>` without a version.
   *
   * The identity is what the source IS — where its files are, how they are served, the props it carries — because a
   * name and a version are only what its author said about it. Keyed on those alone, the first source to arrive held
   * the key for as long as the process ran: a plugin published again under the same version kept its old, now missing
   * URLs, and two spaces each with a `board@1.0.0` of their own were served whichever this process had met first.
   * Worked out from the source rather than handed out in order of arrival, so every worker names one source the same
   * way — the key is also the folder a built bundle is written to, and all of them share it.
   *
   * Never taken as what a bare name means: {@link resolveKey} answers for the plugins this server was set up with, not
   * for whichever space rendered last.
   */
  ensure(name: string, source: PluginSource): string {
    const identity = createHash('sha256')
      .update(
        JSON.stringify([source.js, source.css, isComponentSource(source) ? undefined : source.action, source.props])
      )
      .digest('hex')
      .slice(0, 12);
    const key = `${name}@${source.version ? `${source.version}+` : ''}${identity}`;
    if (!(key in this.plugins)) {
      this.plugins[key] = source;
    }

    return key;
  }

  /**
   * Resolves a caller-supplied name to the effective key stored in the plugins map.
   * Accepts both the exact key (`plitziBuilder@1.0.0`) and the base name (`plitziBuilder`).
   */
  private resolveKey(name: string): string | null {
    if (name in this.plugins) {
      return name;
    }

    const indexed = this.nameIndex.get(name);
    if (indexed && indexed in this.plugins) {
      return indexed;
    }

    return null;
  }

  private pluginDir(name: string): string {
    return path.join(this.outputDir, name);
  }

  private isExpired(compiledAt: number): boolean {
    return Date.now() - compiledAt > this.ttlMs;
  }

  /**
   * Whether anything the bundle was built from has moved on since. Dev mode only.
   *
   * The cache is keyed on time and version, neither of which changes when somebody edits a component: a versioned
   * plugin never expires and an unversioned one lasts a week, so a change to the source showed up nowhere and the
   * server kept serving the bundle it built the first time. In production that is exactly right — a deployment's
   * plugins do not change under it — and while somebody is writing one it is a file that appears to do nothing.
   *
   * Every INPUT, not the entry file. A plugin is a directory and the entry is usually a barrel that re-exports it, so
   * watching only `source.js` answers "nothing has changed" to every edit anybody actually makes — the file whose
   * timestamp moves is the component next to it. The list comes from the build itself (see `compilePlugin`), so it is
   * exactly what went in, including a file imported from another plugin's folder. A bundle built before this existed
   * has no list, and falls back to the entry file rather than claiming to be fresh.
   */
  /**
   * The same question of the entry this process is holding, asked at most once a second.
   *
   * `checkedAt` is stamped on the cached entry rather than kept in a second map, so it cannot outlive what it is about.
   */
  private async isStaleInMemory(cached: CacheEntry, source: PluginSource): Promise<boolean> {
    if (!this.devMode) {
      return false;
    }

    const now = Date.now();
    if (cached.checkedAt && now - cached.checkedAt < STALE_CHECK_MS) {
      return false;
    }

    cached.checkedAt = now;

    return this.isStale({ compiledAt: cached.compiledAt, inputs: cached.inputs }, source);
  }

  /**
   * Whether what a bundle on disk was built from reads differently now — asked once, when a process first finds the
   * bundle, in production as much as in development.
   *
   * A version names a release, and a release is only as good as whoever bumps it: a deployment rebuilt from new source
   * under the same version found last deployment's bundle in its cache folder and served it, with nothing anywhere
   * saying so. The content decides instead. A bundle written before digests were recorded has none, and is built again
   * once. What this server does not build from files — a download, a CDN, a component — is its version's business.
   */
  private async contentChanged(meta: Meta, source: PluginSource): Promise<boolean> {
    const inputs = this.inputsOf(source, meta.inputs ?? []);
    if (inputs.length === 0) {
      return false;
    }

    return meta.digest !== (await digestOf(inputs));
  }

  /** The local files a bundle is built from: what the compiler reported, or the files it was copied from. */
  private inputsOf(source: PluginSource, compiled: string[]): string[] {
    if (isComponentSource(source) || source.action === 'download' || source.action === 'cdn') {
      return [];
    }

    if (compiled.length > 0) {
      return compiled;
    }

    return [source.js, source.css].filter(
      (file): file is string => typeof file === 'string' && file !== '' && !/^https?:\/\//.test(file)
    );
  }

  private async isStale(meta: Meta, source: PluginSource): Promise<boolean> {
    // A remote bundle and an inline component are not files this server compiles, so neither can be behind one.
    // Tested for a SCHEME rather than with `isWebUrl`, which also answers true to anything starting with `/` —
    // correct for the site-relative URLs it was written for, and wrong for every absolute path on this machine.
    if (!this.devMode || !source.js || /^https?:\/\//.test(source.js) || isComponentSource(source)) {
      return false;
    }

    const watched = meta.inputs?.length ? meta.inputs : [source.js];
    // Registered under an entry the bundle was not built from: the plugin moved — `Widget.ts` became
    // `Widget/index.ts` — and nothing about the old files' timestamps can say so. Compared by REAL path, which is what
    // the build records: an entry reached through a symlink (a temp dir, a Yarn portal) is still the same file.
    if (meta.inputs?.length) {
      const entry = await fs.realpath(source.js).catch(() => path.resolve(source.js));
      if (!meta.inputs.includes(entry)) {
        return true;
      }
    }

    // A file that is gone is a change: the bundle was built from it. Counting it as "unchanged" kept serving the
    // bundle of a component that no longer existed; rebuilding either succeeds without it or says what is missing.
    const timestamps = await Promise.all(
      watched.map(file =>
        fs
          .stat(file)
          .then(stats => stats.mtimeMs)
          .catch(() => Number.POSITIVE_INFINITY)
      )
    );

    return timestamps.some(modifiedAt => modifiedAt > meta.compiledAt);
  }

  /**
   * The bundle's URL, stamped with when it was built.
   *
   * Plugin assets are served `immutable` for a year, which is right for a file whose URL identifies its contents
   * and catastrophic for one whose URL never changes: a browser told a resource is immutable does not revalidate
   * it at all — no conditional request, no ETag — so a rebuilt plugin never reaches anyone who had already loaded
   * the old one. Not a stale render either: the page's own CSS is fresh while the plugin's is a year old, and the
   * two disagree in ways nobody can read. The stamp is what makes the promise true.
   */
  private assetUrl(name: string, file: string, compiledAt: number): string {
    return `${this.urlPrefix}/${name}/${file}?v=${compiledAt.toString(36)}`;
  }

  private toEntry(
    name: string,
    hasJS: boolean,
    cssUrl?: string,
    props: Record<string, unknown> = {},
    compiledAt = 0
  ): PluginEntry {
    const keyName = name.split('@')[0];
    const varName = keyName.split('-').join('_').split('.').join('_');

    return {
      name,
      varName,
      keyName,
      js: hasJS ? this.assetUrl(name, 'index.js', compiledAt) : undefined,
      filePath: hasJS ? path.join(this.outputDir, name, 'index.js') : undefined,
      css: cssUrl,
      props
    };
  }

  /**
   * A plugin served from where it was published, with nothing on this server's disk.
   *
   * No `filePath`, which is the whole point: `loadPluginComponents` only imports entries that have one, so a
   * bundle this server did not build never enters the render process — and cannot bring a second copy of React
   * in with it. The template already imports `js` in the browser, so the plugin still renders, just on the
   * client.
   */
  private toRemoteEntry(name: string, source: PluginSource): PluginEntry {
    const keyName = name.split('@')[0];

    return {
      name,
      varName: keyName.split('-').join('_').split('.').join('_'),
      keyName,
      js: source.js,
      css: source.css,
      props: source.props ?? {}
    };
  }

  private isWebUrl(s: string): boolean {
    return s.startsWith('/') || s.startsWith('http://') || s.startsWith('https://');
  }

  /**
   * Builds every registered plugin now rather than on first use. A primary does it before starting its workers, so
   * the workers find each one built — instead of all of them compiling the same plugin into the same folder at once.
   */
  async prepareAll(): Promise<void> {
    await Promise.all(Object.keys(this.plugins).map(key => this.prepare(key)));
  }

  async prepare(name: string): Promise<PluginEntry | null> {
    const key = this.resolveKey(name) ?? name;

    if (this.failed.has(key)) {
      return null;
    }

    const inflight = this.inflight.get(key);
    if (inflight !== undefined) {
      return inflight;
    }

    const source = this.plugins[key] as PluginSource | undefined;
    if (source === undefined) {
      return null;
    }

    if (isComponentSource(source) && !source.js) {
      return this.toEntry(key, false, undefined, source.props);
    }

    // Before every cache and disk check below, because a CDN plugin has no build: there is nothing to write, to
    // expire, or to find missing on disk.
    if (!isComponentSource(source) && source.action === 'cdn') {
      return this.toRemoteEntry(key, source);
    }

    const cached = this.mem.get(key);
    let missing = false;
    if (cached && !this.isExpired(cached.compiledAt)) {
      const jsOk = await this.fileExists(path.join(this.pluginDir(key), 'index.js'));
      if (jsOk) {
        /**
         * The disk check below never runs while this process holds the entry in memory, and a versioned plugin never
         * expires — so without this a dev server serves the bundle it built when it started, for as long as it runs.
         * Nothing else brings it back either: the components are named by PATH rather than imported, so editing one
         * does not even restart the watcher.
         */
        if (!(await this.isStaleInMemory(cached, source))) {
          return cached.entry;
        }

        // Dropped rather than rebuilt here, so the rebuild goes through the in-flight map at the end of this method
        // and two renders arriving together share one build instead of writing the same directory twice.
        serverLog.info('SSR', `Plugin "${key}" source changed since it was built, rebuilding…`);
        this.mem.delete(key);
        await fs.rm(this.pluginDir(key), { recursive: true, force: true });
      } else {
        // Its bundle was removed from disk under this server (`tmp/` deleted by hand): built again, said as one episode.
        serverLog.info('SSR', `Plugin "${key}" output missing, rebuilding…`);
        this.mem.delete(key);
        missing = true;
      }
    }

    const meta = await this.readMeta(key);
    if (meta) {
      const sourceVersion = source.version;

      if ((await this.isStale(meta, source)) || (await this.contentChanged(meta, source))) {
        serverLog.info('SSR', `Plugin "${key}" source changed since it was built, rebuilding…`);
        await fs.rm(this.pluginDir(key), { recursive: true, force: true });
      } else if (sourceVersion && meta.version !== sourceVersion) {
        // Version changed — nuke disk cache so build() starts clean
        serverLog.info(
          'SSR',
          `Plugin "${key}" version changed (${meta.version ?? 'none'} → ${sourceVersion}), rebuilding…`
        );
        await fs.rm(this.pluginDir(key), { recursive: true, force: true });
      } else if (sourceVersion || !this.isExpired(meta.compiledAt)) {
        // Versioned plugins never expire; unversioned respect TTL
        const jsOk = await this.fileExists(path.join(this.pluginDir(key), 'index.js'));
        if (jsOk) {
          const sourceCss = source.css;
          let cssUrl: string | undefined;
          if (await this.fileExists(path.join(this.pluginDir(key), 'index.css'))) {
            cssUrl = this.assetUrl(key, 'index.css', meta.compiledAt);
          } else if (sourceCss && this.isWebUrl(sourceCss)) {
            cssUrl = sourceCss;
          }

          const entry = this.toEntry(key, true, cssUrl, source.props, meta.compiledAt);
          this.remember(key, { compiledAt: meta.compiledAt, entry, inputs: meta.inputs });

          return entry;
        }
      }
    }

    const promise = this.build(key, source).finally(() => this.inflight.delete(key));
    this.inflight.set(key, promise);
    if (missing) {
      this.restore(key, promise);
    }

    return promise;
  }

  /**
   * Bundles that vanished from disk under a running server are built again as one episode: said once when the first
   * is noticed and once when the last is built — how many, how long, which failed — at the level it was noticed at.
   * Said per plugin, it was a warning for each and a "ready" for each at a level a project's terminal does not show,
   * so the rebuild never said it had finished.
   */
  private restore(key: string, build: Promise<PluginEntry | null>): void {
    if (!this.restoring) {
      this.restoring = { started: Date.now(), pending: new Set(), rebuilt: 0, failed: [] };
      const where = path.relative(process.cwd(), this.outputDir) || this.outputDir;
      serverLog.warn('SSR', `Plugin bundles missing from ${where}: building them again…`);
    }

    const episode = this.restoring;
    clearTimeout(episode.closing);
    episode.pending.add(key);
    void build.then(entry => {
      episode.pending.delete(key);
      if (entry) {
        episode.rebuilt += 1;
      } else {
        episode.failed.push(key);
      }

      if (episode.pending.size > 0) {
        return;
      }

      // A render asks for its plugins one after another: the next may notice its own bundle missing a moment after
      // this one is built, and belongs to the same episode.
      episode.closing = setTimeout(() => {
        if (this.restoring !== episode || episode.pending.size > 0) {
          return;
        }

        this.restoring = undefined;
        const seconds = ((Date.now() - episode.started) / 1000).toFixed(1);
        const failed =
          episode.failed.length > 0
            ? ` — ${String(episode.failed.length)} failed (${episode.failed.join(', ')}), said above`
            : '';
        serverLog.warn('SSR', `Plugin bundles built again: ${String(episode.rebuilt)} in ${seconds}s${failed}`);
      }, RESTORE_SETTLE_MS);
      episode.closing.unref();
    });
  }

  private async build(name: string, source: PluginSource): Promise<PluginEntry | null> {
    const dir = this.pluginDir(name);
    await fs.mkdir(dir, { recursive: true });

    const jsPath = source.js;
    const cssPath = source.css;
    const action = isComponentSource(source)
      ? source.js
        ? detectAction(source.js)
        : undefined
      : (source.action ?? detectAction(source.js));

    if (!jsPath || !action) {
      return this.toEntry(name, false, undefined, source.props);
    }

    serverLog.info('SSR', `Plugin "${name}" building (${action}: ${jsPath})…`);

    try {
      let cssUrl: string | undefined;
      // What the bundle was built from: what a dev server watches, and what its content digest is taken over. Only a
      // compiled plugin has a list; a copied file is its own input, and a downloaded one has none of this server's.
      let buildInputs: string[] = [];

      if (action === 'compile') {
        const { hasCSS, inputs } = await compilePlugin(jsPath, dir, this.devMode);
        buildInputs = inputs;
        if (hasCSS) {
          cssUrl = `${this.urlPrefix}/${name}/index.css`;
        } else if (cssPath) {
          if (this.isWebUrl(cssPath)) {
            cssUrl = cssPath;
          } else {
            await copyPluginStylesheet(cssPath, dir);
            cssUrl = `${this.urlPrefix}/${name}/index.css`;
          }
        }
      } else if (action === 'download') {
        const jsRes = await fetch(jsPath);
        if (!jsRes.ok) {
          throw new Error(`HTTP ${jsRes.status} downloading ${jsPath}`);
        }

        await writeFileAtomic(path.join(dir, 'index.js'), await jsRes.text());
        if (cssPath) {
          const isRemote = cssPath.startsWith('http://') || cssPath.startsWith('https://');
          if (isRemote) {
            await copyPluginStylesheet(cssPath, dir);
          } else if (this.isWebUrl(cssPath)) {
            cssUrl = cssPath; // absolute local path — serve as-is
          } else {
            await copyPluginStylesheet(cssPath, dir);
          }

          cssUrl = `${this.urlPrefix}/${name}/index.css`;
        }
      } else {
        await copyPlugin(jsPath, dir, 'index.js');
        if (cssPath) {
          if (this.isWebUrl(cssPath)) {
            cssUrl = cssPath;
          } else {
            await copyPluginStylesheet(cssPath, dir);
            cssUrl = `${this.urlPrefix}/${name}/index.css`;
          }
        }
      }

      const compiledAt = Date.now();
      const inputs = this.inputsOf(source, buildInputs);
      await this.writeMeta(name, {
        compiledAt,
        version: source.version,
        inputs: buildInputs,
        ...(inputs.length > 0 ? { digest: await digestOf(inputs) } : {})
      });

      // Stamped after the build, so a rebuild changes the URL the page asks for and the `immutable` the assets are
      // served with becomes a promise this server can keep.
      if (cssUrl?.startsWith(this.urlPrefix)) {
        cssUrl = this.assetUrl(name, 'index.css', compiledAt);
      }

      const entry = this.toEntry(name, true, cssUrl, source.props, compiledAt);
      this.remember(name, { compiledAt, entry, inputs: buildInputs });
      serverLog.info('SSR', `Plugin "${name}" ready → ${entry.js}`);
      return entry;
    } catch (err) {
      serverLog.error('SSR', `Plugin "${name}" build failed (js: ${source.js ?? 'none'})`, err);
      this.failed.add(name);
      return null;
    }
  }

  async getEntries(names: string[]): Promise<PluginEntry[]> {
    if (names.length === 0) {
      return [];
    }

    const results = await Promise.all(names.map(n => this.prepare(n)));

    return results.filter((e): e is PluginEntry => e !== null && e.js !== undefined);
  }

  /**
   * Where the scripts of the plugins it serves come from besides this server: the origin of each one published
   * elsewhere (`toRemoteEntry`). What a page's Content-Security-Policy keeps when its owner lists the scripts it may run.
   */
  remoteOrigins(): string[] {
    const origins = new Set<string>();
    for (const source of Object.values(this.plugins)) {
      if (typeof source.js === 'string' && /^https?:\/\//.test(source.js)) {
        origins.add(new URL(source.js).origin);
      }
    }

    return [...origins];
  }

  getComponents(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [name, source] of Object.entries(this.plugins)) {
      if (isComponentSource(source)) {
        // Use base name (without @version) so the SDK can find the component by renderType
        out[name.replace(/@[^@]*$/, '')] = source.component;
      }
    }

    return out;
  }

  /**
   * Drops what this process remembers of a plugin — its entry, its failure, which version its name means — and
   * leaves the disk alone. What an invalidation elsewhere in the fleet does here: that process removes the files,
   * and each of the others only has to stop pointing at them.
   */
  forget(name?: string, version?: string): void {
    if (!name) {
      this.mem.clear();
      this.failed.clear();
      this.nameIndex.clear();

      return;
    }

    const keysToEvict = new Set<string>();
    for (const key of [...Object.keys(this.plugins), ...this.mem.keys(), ...this.failed]) {
      if (isKeyOf(key, name, version)) {
        keysToEvict.add(key);
      }
    }

    for (const key of keysToEvict) {
      this.mem.delete(key);
      this.failed.delete(key);
    }

    const indexed = this.nameIndex.get(name);
    if (indexed !== undefined && isKeyOf(indexed, name, version)) {
      this.nameIndex.delete(name);
    }
  }

  async invalidate(name?: string, version?: string): Promise<void> {
    this.forget(name, version);
    if (!name) {
      await fs.rm(this.outputDir, { recursive: true, force: true });

      return;
    }

    try {
      const entries = await fs.readdir(this.outputDir);
      await Promise.all(
        entries
          .filter(entry => isKeyOf(entry, name, version))
          .map(entry => fs.rm(path.join(this.outputDir, entry), { recursive: true, force: true }))
      );
    } catch {
      // outputDir doesn't exist yet — nothing to clean
    }
  }

  destroy(): void {
    this.mem.clear();
    this.failed.clear();
    this.nameIndex.clear();
  }

  private async readMeta(name: string): Promise<Meta | null> {
    try {
      const raw = await fs.readFile(path.join(this.pluginDir(name), META_FILE), 'utf-8');
      return JSON.parse(raw) as Meta;
    } catch {
      return null;
    }
  }

  private async writeMeta(name: string, meta: Meta): Promise<void> {
    await writeFileAtomic(path.join(this.pluginDir(name), META_FILE), JSON.stringify(meta));
  }

  private async fileExists(p: string): Promise<boolean> {
    return fs
      .access(p)
      .then(() => true)
      .catch(() => false);
  }
}
