import fs from 'node:fs';
import path from 'node:path';

/**
 * What the workspace's Vite configs share. Plain JavaScript with its types beside it (`viteBuild.d.mts`): a config that
 * imports another project's TypeScript is a build error of its own `tsconfig` (TS6059, TS6307), and a declaration is not.
 */

/**
 * Skips rewriting a declaration whose content is already on disk (`beforeWriteFile` of `vite-plugin-dts`). Every build
 * regenerates every `.d.ts`, unchanged ones included, and replacing hundreds of files at once is what makes the editors
 * holding them open fall over.
 */
export const skipUnchangedDts = (filePath, content) => {
  try {
    if (fs.readFileSync(filePath, 'utf8') === content) {
      return false;
    }
  } catch {
    // Not there yet — first build, or a new module. Write it.
  }

  return undefined;
};

/** One entry per folder of `src` (`exports` "./*" → a folder's index), and the root, which carries types alone. */
const folderEntries = root =>
  Object.fromEntries([
    ['index', path.resolve(root, 'src/index.ts')],
    ...fs
      .readdirSync(path.resolve(root, 'src'), { withFileTypes: true })
      .filter(entry => entry.isDirectory() && fs.existsSync(path.resolve(root, 'src', entry.name, 'index.ts')))
      .map(entry => [`${entry.name}/index`, path.resolve(root, 'src', entry.name, 'index.ts')])
  ]);

/** The options of `vite-plugin-dts` for a package that runs on Node. */
export const nodeLibraryDts = {
  include: ['src'],
  entryRoot: 'src',
  exclude: ['**/*.test.ts', '**/tests/**'],
  tsconfigPath: './tsconfig.app.json',
  // The declarations are written against the other packages' declarations, as a consumer reads them.
  compilerOptions: { customConditions: [] },
  beforeWriteFile: skipUnchangedDts
};

/** The `build` of a package that runs on Node alone (`sdk-actions`, `sdk-kernel`, `sdk-runtime`), from its folder. */
export const nodeLibraryBuild = (root, mode) => ({
  // Kept during development so `beforeWriteFile` has something to compare against.
  emptyOutDir: mode === 'production',
  lib: { entry: folderEntries(root), formats: ['es'] },
  rollupOptions: {
    // Every package is the consumer's to install: what this one names is resolved where it runs.
    external: id => id.startsWith('node:') || (!id.startsWith('.') && !path.isAbsolute(id)),
    // One file per entry and what they share in a few chunks: Node resolves, loads and links each module it imports,
    // and a server's start is mostly that. One copy of each module whichever entries a process imports — the log's
    // level and the fleet's link are state of the process.
    output: { format: 'es', entryFileNames: '[name].mjs', chunkFileNames: 'chunks/[name]-[hash].mjs' }
  },
  target: 'node20',
  ssr: true,
  minify: false
});
