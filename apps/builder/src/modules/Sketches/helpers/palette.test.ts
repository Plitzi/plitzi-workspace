import { describe, expect, it } from 'vitest';

import { paletteEntries } from './palette';

const pages = [
  { id: 'p1', title: 'Landing' },
  { id: 'p2', title: 'Pricing' }
];

describe('⌘K', () => {
  it('lists only what does something now, then tools, pages and the library', () => {
    const entries = paletteEntries('', pages, action => action === 'undo' || action === 'paste-style');

    expect(entries.filter(entry => entry.kind === 'action').map(entry => entry.id)).toEqual([
      'action:undo',
      'action:paste-style'
    ]);
    expect(entries.some(entry => entry.kind === 'tool')).toBe(true);
  });

  it('finds by every word typed, in a label or its group', () => {
    expect(paletteEntries('go pric', pages, () => true).map(entry => entry.id)).toEqual(['page:p2']);
    expect(paletteEntries('newsletter', pages, () => true).map(entry => entry.id)).toContain('block:newsletter');
    expect(paletteEntries('paste style', pages, () => true)[0].id).toBe('action:paste-style');
  });
});
