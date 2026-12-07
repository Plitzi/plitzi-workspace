import fs from 'node:fs/promises';
import path from 'node:path';

import { isRecord } from '@plitzi/sdk-shared/helpers';

export type InstalledPackage = { dir: string; version: string };

export const readManifest = async (dir: string): Promise<Record<string, unknown> | undefined> => {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(path.join(dir, 'package.json'), 'utf-8'));

    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Where Node finds a package from the project's root, and its version: the nearest `node_modules` holding it. Read
 * off its folder, never `require.resolve`: a package whose `exports` leaves out `package.json` (every `@plitzi` one)
 * would not be found.
 */
export const installedOf = async (root: string, name: string): Promise<InstalledPackage | undefined> => {
  for (let dir = root; ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, 'node_modules', name);
    const manifest = await readManifest(candidate);
    if (manifest && typeof manifest.version === 'string') {
      return { dir: await fs.realpath(candidate), version: manifest.version };
    }

    if (path.dirname(dir) === dir) {
      return undefined;
    }
  }
};
