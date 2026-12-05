import { describe, expect, it } from 'vitest';

import { canvasEditCss, EDIT_CANVAS_CSS } from './canvasEditCss';

describe('the canvas while it is edited', () => {
  it('lets no pseudo-element of the space stand between a click and the element beneath it', () => {
    expect(canvasEditCss(false)).toBe(EDIT_CANVAS_CSS);
    expect(EDIT_CANVAS_CSS).toContain('.plitzi-component::after');
    expect(EDIT_CANVAS_CSS).toContain('pointer-events: none');
    // Outside every layer, so it is above the space's own styles, which the canvas keeps in one.
    expect(EDIT_CANVAS_CSS).not.toContain('@layer');
  });

  it('leaves the page as published in preview: its stretched links open what they cover', () => {
    expect(canvasEditCss(true)).toBe('');
  });
});
