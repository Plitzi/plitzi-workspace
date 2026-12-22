import fs from 'node:fs/promises';
import path from 'node:path';

import chalk from 'chalk';

import { PackError, packPlugin } from '../../pack';
import { fileNameOf } from '../plugin/packPlugin';
import { uploadZip } from '../plugin/uploadPlugin';
import { fail } from '../shared/terminal';

import type { PushOutcome } from './pushOutcome';
import type { ConnectedSpace, Connection } from '../../account/connection';
import type { Target } from '../plugin/uploadPlugin';

/** A plugin packed as `plitzi plugin pack` packs it, and uploaded and installed as `plitzi plugin upload` does. */
export const pushPlugin = async (
  root: string,
  connection: Connection,
  space: ConnectedSpace,
  { folders, target, version }: { folders: string[]; target: Target; version: string }
): Promise<PushOutcome> => {
  const base = fileNameOf(folders[0]);
  const zip = path.join(root, 'dist/plugins', `${base}-${version}.zip`);
  let packed: Awaited<ReturnType<typeof packPlugin>>;
  try {
    packed = await packPlugin({
      root,
      source: { kind: 'elements', folders },
      base,
      version,
      outDir: path.join(root, 'dist/plugins', base),
      zip
    });
  } catch (error) {
    if (!(error instanceof PackError)) {
      throw error;
    }

    fail('does-not-build', error.message);

    return 'failed';
  }

  if ('problem' in packed.source) {
    console.log(chalk.yellow(`  Its source is not kept, so the space can be taken out with ${base} built only:`));
    console.log(chalk.yellow(`  ${packed.source.problem}`));
  }

  return uploadZip(connection, space, {
    zip: await fs.readFile(zip),
    filename: path.basename(zip),
    target,
    ...('file' in packed.source ? { source: await fs.readFile(packed.source.file) } : {})
  });
};
