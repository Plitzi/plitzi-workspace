import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const orderIn = (path: string): string | undefined =>
  /@layer [\w-]+(?:, [\w-]+)+;/.exec(readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8'))?.[0];

// The canvas loads the SDK's sheet beside its own, and the first order read is the one that holds: with another, the
// base's reset won over every border the elements draw.
describe('the order of the layers', () => {
  it('is the same on the site and on the builder’s canvas', () => {
    const canvas = orderIn('../../../builder/src/modules/Builder/Assets/index-iframe.scss');

    expect(canvas).toBeDefined();
    expect(canvas).toBe(orderIn('./plitzi-sdk.scss'));
  });
});
