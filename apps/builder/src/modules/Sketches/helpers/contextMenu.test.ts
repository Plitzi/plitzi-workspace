import { describe, expect, it } from 'vitest';

import { CONTEXT_MENU_GROUPS, menuSpot } from './contextMenu';
import { SKETCH_ACTIONS } from './keys';

describe('the right click’s menu', () => {
  it('opens where it is clicked, kept inside the window near its edges', () => {
    const room = { width: 1000, height: 700 };
    const size = { width: 220, height: 300 };

    expect(menuSpot({ x: 100, y: 100 }, size, room)).toEqual({ left: 100, top: 100 });
    expect(menuSpot({ x: 950, y: 650 }, size, room)).toEqual({ left: 776, top: 396 });
  });

  it('lists each action once, all of them but letting go', () => {
    const listed = CONTEXT_MENU_GROUPS.flat();

    expect(new Set(listed).size).toBe(listed.length);
    expect(SKETCH_ACTIONS.filter(action => !listed.includes(action))).toEqual(['undo', 'redo', 'deselect']);
  });
});
