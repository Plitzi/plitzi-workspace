import { describe, expect, it } from 'vitest';

import { UNTOUCHED_MS, untouchedPagesOf } from './untouched';

import type { SketchPage } from '@plitzi/sdk-shared/sketch';

const page = (id: string, updatedAt: number): SketchPage => ({ id, updatedAt }) as SketchPage; // Only what is read of a page here: its id and when it last changed.

describe('the pages nobody has touched', () => {
  it('are those unchanged past three months, the oldest first', () => {
    const now = 10 * UNTOUCHED_MS;

    expect(
      untouchedPagesOf([page('fresh', now - 1000), page('old', now - 2 * UNTOUCHED_MS), page('older', 0)], now).map(
        each => each.id
      )
    ).toEqual(['older', 'old']);
  });
});
