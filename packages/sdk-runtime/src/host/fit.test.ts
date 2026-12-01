import { describe, expect, it } from 'vitest';

import { fitOf } from './fit';

/** A runtime that holds `idleMb` empty and may use `share` of `limitMb`, as the runner service reckons its room. */
const roomOf = (limitMb: number, idleMb: number, share = 0.85) => ({
  roomMb: Math.floor(limitMb * share - idleMb),
  memoryForMb: (footprintMb: number) => Math.ceil((idleMb + footprintMb) / share)
});

describe('whether a runtime can run its own functions', () => {
  it('names each function it can never run, and the memory at which the largest would', () => {
    // Pizarra on 256 MB: its server held ~197 at rest, and every function — small, 44 MB held — failed every time.
    const functions = {
      tasks: [
        { namespace: 'board', action: 'list' },
        { namespace: 'board', action: 'export', limits: { size: 'medium' } }
      ],
      routes: ['/brand/pizarra.svg']
    };
    const fit = fitOf(functions, roomOf(256, 197));

    expect(fit.roomMb).toBe(20);
    expect(fit.unfit).toEqual([
      { name: 'board.export', size: 'medium', needsMb: 149 },
      { name: 'board.list', size: 'small', needsMb: 44 },
      { name: 'its routes', size: 'small', needsMb: 44 }
    ]);
    expect(fit.needsMemoryMb).toBe(408);
    // At what it says it needs, the largest fits.
    expect(fitOf(functions, roomOf(fit.needsMemoryMb, 197)).unfit).toEqual([]);
  });

  it('runs every one at the size it declares for them all, and says nothing when each fits', () => {
    const functions = { limits: { size: 'large' }, tasks: [{ namespace: 'a', action: 'b' }], jobs: { nightly: {} } };

    expect(fitOf(functions, roomOf(256, 100)).unfit.map(({ name, size }) => [name, size])).toEqual([
      ['a.b', 'large'],
      ['nightly', 'large']
    ]);
    expect(fitOf(functions, roomOf(1024, 100)).unfit).toEqual([]);
  });

  it('has nothing to fit when it declares no function', () => {
    expect(fitOf({}, roomOf(256, 197))).toEqual({ roomMb: 20, unfit: [], needsMemoryMb: Math.ceil(197 / 0.85) });
  });
});
