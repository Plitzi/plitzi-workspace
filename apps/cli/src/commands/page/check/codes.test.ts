import { describe, expect, it } from 'vitest';

import { fixesOf, fixesText, PAGE_CHECK_CODES } from './codes';

describe('the fixes of what a page check found', () => {
  it('says each code’s once, however many pages and widths met it', () => {
    const issues = [
      { code: 'label-wraps' as const, message: 'a', width: 390 },
      { code: 'label-wraps' as const, message: 'b', width: 1440 }
    ];

    expect(fixesText([{ issues }, { issues }])).toEqual([
      'How to fix:',
      `  label-wraps → ${PAGE_CHECK_CODES['label-wraps'].fix}`
    ]);
    expect(fixesOf([{ issues }])).toEqual({ 'label-wraps': PAGE_CHECK_CODES['label-wraps'].fix });
  });

  it('says nothing of pages that are whole', () => {
    expect(fixesText([{ issues: [] }])).toEqual([]);
  });
});
