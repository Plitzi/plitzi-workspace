import { describe, expect, it } from 'vitest';

import { getDirectories } from './ListHelper';

import type { Resource } from '@plitzi/sdk-shared';

const file = (id: string, type: Exclude<Resource['type'], 'plugin'>): Resource => ({
  id,
  cdnIdentifier: 'seed-cdn',
  bucketIdentifier: 'bucket',
  name: id.split('/').pop() ?? id,
  path: id,
  type,
  size: 1
});

const names = (directories: ReturnType<typeof getDirectories>) => directories.map(directory => directory.name);

describe('getDirectories', () => {
  it('opens a bucket on where uploads go, with its own folders beside them', () => {
    const directories = getDirectories('pizarra/assets', [
      file('pizarra/assets/logo.png', 'image'),
      file('pizarra/assets/icons/star.svg', 'image')
    ]);

    expect(names(directories).toSorted()).toEqual(['All resources', 'Plugins', 'Snippets', 'icons']);
  });
});
