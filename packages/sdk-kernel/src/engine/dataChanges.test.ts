import { describe, expect, it, vi } from 'vitest';

import { gatherDataChanges, spaceDataChangeOf } from './dataChanges';

describe('a space’s data written by a run', () => {
  it('is read back as it travelled, and nothing else is', () => {
    expect(spaceDataChangeOf(JSON.stringify({ spaceId: 7, environment: 'main', tenant: 'lola' }))).toEqual({
      spaceId: 7,
      environment: 'main',
      tenant: 'lola'
    });
    expect(spaceDataChangeOf(JSON.stringify({ spaceId: 7, environment: 'main', tenant: '' }))).toEqual({
      spaceId: 7,
      environment: 'main'
    });
    expect(spaceDataChangeOf('{"spaceId":"7","environment":"main"}')).toBeUndefined();
    expect(spaceDataChangeOf('not json')).toBeUndefined();
  });

  // A run that writes ten keys of one tenant dropped the pages ten times, and said so ten times on the bus.
  it('is told once for every space, environment and tenant a turn wrote', async () => {
    const flush = vi.fn();
    const told = gatherDataChanges(flush);
    told({ spaceId: 1, environment: 'main', tenant: 'lola' });
    told({ spaceId: 1, environment: 'main', tenant: 'lola' });
    told({ spaceId: 1, environment: 'main' });
    told({ spaceId: 2, environment: 'production' });

    expect(flush).not.toHaveBeenCalled();

    await Promise.resolve();

    expect(flush.mock.calls).toEqual([
      [{ spaceId: 1, environment: 'main', tenant: 'lola' }],
      [{ spaceId: 1, environment: 'main' }],
      [{ spaceId: 2, environment: 'production' }]
    ]);

    told({ spaceId: 1, environment: 'main', tenant: 'lola' });
    await Promise.resolve();

    expect(flush).toHaveBeenCalledTimes(4);
  });
});
