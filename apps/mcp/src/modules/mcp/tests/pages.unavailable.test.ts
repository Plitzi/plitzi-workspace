import { describe, expect, it } from 'vitest';

import { buildSpace, capturing, checkBatch } from './helpers';
import { readResource } from '../resources';
import { apply } from '../tools';

import type { Space } from '../helpers';
import type { AIPageSkeleton } from '../types';

const skeleton = (space: Space, ref: string) =>
  readResource(space, { environment: 'main' }, `plitzi://schema/main/pages/${ref}`)?.data as AIPageSkeleton;

describe('MCP — the unavailable page', () => {
  it('makes the page drawn when the space cannot be served, with when, and reads both back', async () => {
    const cap = capturing(buildSpace());
    const result = await apply(
      {
        operations: [
          {
            type: 'upsertPage',
            ref: 'down',
            label: 'Back soon',
            pageType: 'unavailable',
            unavailableWhen: ['serverDown', 'providerFailed']
          }
        ]
      },
      buildSpace(),
      cap.persisters
    );

    // No address of its own, so no nudge to give it one.
    expect(JSON.stringify(result)).not.toContain('without a slug');
    expect(skeleton(cap.saved(), 'down')).toMatchObject({
      pageType: 'unavailable',
      unavailableWhen: ['serverDown', 'providerFailed']
    });
    expect(cap.saved().schema.flat.down.attributes).not.toHaveProperty('slug');

    // Said again as null: every case.
    await apply(
      { operations: [{ type: 'upsertPage', ref: 'down', unavailableWhen: null }] },
      cap.saved(),
      cap.persisters
    );
    expect(cap.saved().schema.flat.down.attributes).not.toHaveProperty('unavailableWhen');

    // One per space.
    const twice = checkBatch(
      { operations: [{ type: 'upsertPage', ref: 'gone', pageType: 'unavailable' }] },
      cap.saved()
    );
    expect(twice.errors.some(error => error.message.includes('unavailable-page-twice'))).toBe(true);
  });

  it('leaves when it is drawn behind once the page is another', async () => {
    const cap = capturing(buildSpace());
    await apply(
      { operations: [{ type: 'upsertPage', ref: 'down', pageType: 'unavailable', unavailableWhen: ['serverDown'] }] },
      buildSpace(),
      cap.persisters
    );
    await apply({ operations: [{ type: 'upsertPage', ref: 'down', pageType: 'page' }] }, cap.saved(), cap.persisters);

    expect(cap.saved().schema.flat.down.attributes).not.toHaveProperty('unavailableWhen');
    expect(skeleton(cap.saved(), 'down').pageType).toBeUndefined();
  });

  it('refuses when it is drawn on a page that is not the unavailable page, naming the one that takes it', async () => {
    const result = await apply(
      { operations: [{ type: 'upsertPage', ref: 'home', unavailableWhen: ['serverDown'] }] },
      buildSpace(),
      capturing(buildSpace()).persisters
    );

    expect(JSON.stringify(result)).toContain('only that page says when it is drawn');
  });
});
