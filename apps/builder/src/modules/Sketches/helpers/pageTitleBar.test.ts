import { describe, expect, it } from 'vitest';

import { TITLE_BAR, titleBarOf } from './pageTitleBar';

describe('a page’s title bar', () => {
  it('holds its title and its problems in words on a page shown wide enough', () => {
    expect(titleBarOf(400)).toEqual({ maxWidth: 400, title: true, problems: true, problemsInWords: true });
  });

  it('keeps the problems’ count alone, then Play alone, as the page shown narrows — never narrower than Play', () => {
    expect(titleBarOf(120)).toEqual({ maxWidth: 120, title: true, problems: true, problemsInWords: false });
    expect(titleBarOf(66)).toEqual({ maxWidth: 66, title: false, problems: true, problemsInWords: false });
    expect(titleBarOf(40)).toEqual({ maxWidth: 40, title: false, problems: false, problemsInWords: false });
    expect(titleBarOf(8).maxWidth).toBe(TITLE_BAR.least);
  });
});
