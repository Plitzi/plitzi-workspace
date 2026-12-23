import { describe, expect, it } from 'vitest';

import { sidePanelRoom } from './useSidePanelRoom';

describe('sidePanelRoom', () => {
  it('lets a side panel take what the person sets on a wide window, its share of a narrow one', () => {
    expect(sidePanelRoom(1920, 332, 0.28)).toEqual({ minWidth: 332, maxWidth: 800 });
    expect(sidePanelRoom(1280, 332, 0.28)).toEqual({ minWidth: 332, maxWidth: 800 });
    expect(sidePanelRoom(1200, 332, 0.28)).toEqual({ minWidth: 332, maxWidth: 336 });
    // A laptop at 1080: its share is less than a panel can be read at.
    expect(sidePanelRoom(1080, 332, 0.22)).toEqual({ minWidth: 332, maxWidth: 332 });
  });
});
