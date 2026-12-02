import fs from 'node:fs/promises';
import path from 'node:path';

import { offlineDataOf, oneEmptyPage } from '../../../modules/ssr/tests/offlineData';

import type { OfflineDataRaw } from '@plitzi/sdk-shared';

/**
 * The author script a project's server runs on a save, as the CLI writes it in what matters here: it hands the
 * documents over IPC and exits 0, or says what it refused and exits 1. These documents are the ones in `next.json`,
 * and every run leaves a mark in `runs/`, so a test knows it ran even when nothing changed.
 */
const AUTHOR_SCRIPT = `import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

mkdirSync('runs', { recursive: true });
writeFileSync(\`runs/\${Date.now()}-\${process.pid}\`, '');
let documents;
try {
  documents = JSON.parse(readFileSync('next.json', 'utf-8'));
} catch {
  console.error('[author] refused: the space does not author');
  process.exitCode = 1;
}

if (documents && process.argv.includes('--ipc')) {
  process.send(documents, () => process.disconnect());
} else {
  process.disconnect?.();
}
`;

/** A space of one page titled `title`: what the page's `<title>` says, so a test reads which documents it was served. */
export const titled = (title: string): OfflineDataRaw =>
  offlineDataOf({
    ...oneEmptyPage,
    flat: {
      home: {
        ...oneEmptyPage.flat.home,
        attributes: { ...oneEmptyPage.flat.home.attributes, seoEnabled: true, seoPageTitle: title }
      }
    },
    definition: { name: 'Shop', permanentUrl: 'shop' }
  });

/** A tenant as `state/tenants.json` keeps it. */
export const kept = (id: string, slug: string, status: string, brand = {}) => ({
  id,
  slug,
  name: slug,
  status,
  brand,
  version: 1,
  domains: [],
  members: [],
  invites: []
});

/** What a project's server reads from the environment. */
const ENV_KEYS = [
  'PORT',
  'HOST',
  'NODE_ENV',
  'PLITZI_HOST_KEY',
  'PLITZI_ENVIRONMENT',
  'PLITZI_SERVER_URL',
  'TLS_CERT',
  'TLS_KEY',
  'PUBLIC_URL'
] as const;

/** Each test starts without them; what it answers puts them back as they were. */
export const clearProjectEnv = (): (() => void) => {
  const saved = Object.fromEntries(ENV_KEYS.map(key => [key, process.env[key]]));
  for (const key of ENV_KEYS) {
    Reflect.deleteProperty(process.env, key);
  }

  return () => {
    for (const key of ENV_KEYS) {
      const value = saved[key];
      if (value === undefined) {
        Reflect.deleteProperty(process.env, key);
      } else {
        process.env[key] = value;
      }
    }
  };
};

/** A file of the project at `root`, its folders made. */
export const writeIn = async (root: string, file: string, text: string): Promise<void> => {
  await fs.mkdir(path.dirname(path.join(root, file)), { recursive: true });
  await fs.writeFile(path.join(root, file), text);
};

/** The least a project starts with: its manifest, its space, its folders, the author script and the key it signs with. */
export const writeProject = async (root: string): Promise<void> => {
  await writeIn(root, 'package.json', '{ "type": "module" }\n');
  await writeIn(root, 'src/space/index.ts', 'export const space = {};\n');
  await writeIn(root, 'src/plugins/.gitkeep', '');
  await writeIn(root, 'src/data/products.json', '{ "items": [] }\n');
  await writeIn(root, '.plitzi/author.ts', AUTHOR_SCRIPT);
  await writeIn(root, '.env', 'PLITZI_SIGNING_SECRET=secret\n');
  await writeIn(root, '.env.example', 'PLITZI_SIGNING_SECRET=\n');
};
