import { describe, expect, it } from 'vitest';

import { activityAsked } from './ActivityPanelContext';

describe('activityAsked', () => {
  it('reads the panel a link opens the builder at, and nothing else', () => {
    expect(activityAsked('?panel=activity')).toBe(true);
    expect(activityAsked('?env=main&panel=activity')).toBe(true);
    expect(activityAsked('?panel=layers')).toBe(false);
    expect(activityAsked('')).toBe(false);
  });
});
