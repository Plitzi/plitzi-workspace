import { describe, expect, it } from 'vitest';

import { panelAsked } from './SidebarPanelContext';

describe('panelAsked', () => {
  it('reads the panel a link opens the builder at, among the ones that may be linked to', () => {
    const known = ['activity', 'comments'];

    expect(panelAsked('?panel=activity', known)).toBe('activity');
    expect(panelAsked('?env=main&panel=comments', known)).toBe('comments');
    expect(panelAsked('?panel=layers', known)).toBeUndefined();
    expect(panelAsked('', known)).toBeUndefined();
  });
});
