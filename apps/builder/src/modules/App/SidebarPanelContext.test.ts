import { describe, expect, it } from 'vitest';

import { panelAsked } from './SidebarPanelContext';

describe('panelAsked', () => {
  it('reads the panel a link opens the builder at, among the ones that may be linked to', () => {
    expect(panelAsked('?panel=activity')).toBe('activity');
    expect(panelAsked('?env=main&panel=comments')).toBe('comments');
    expect(panelAsked('?panel=layerManager')).toBeUndefined();
    expect(panelAsked('')).toBeUndefined();
  });
});
