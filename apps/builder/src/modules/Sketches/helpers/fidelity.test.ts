import { describe, expect, it } from 'vitest';

import { drawnAs, fidelityOf } from './fidelity';

describe('how new pages are drawn', () => {
  it('adds them as the draft chosen, a design saying none, and reads a kept value or falls back to a design', () => {
    const added = drawnAs(
      [
        { op: 'addPage', id: 'p', title: 'P' },
        { op: 'updateSketch', title: 'S' }
      ],
      'hand-drawn'
    );

    expect(added[0]).toMatchObject({ op: 'addPage', fidelity: 'hand-drawn' });
    expect(added[1]).toEqual({ op: 'updateSketch', title: 'S' });
    expect(drawnAs([{ op: 'addPage', id: 'p', title: 'P' }], 'design')[0]).not.toHaveProperty('fidelity');
    expect(fidelityOf('wireframe')).toBe('wireframe');
    expect(fidelityOf('sketchy')).toBe('design');
  });
});
