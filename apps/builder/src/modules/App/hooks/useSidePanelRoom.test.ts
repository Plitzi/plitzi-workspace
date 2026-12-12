import { describe, expect, it } from 'vitest';

import { sidePanelRoom } from './useSidePanelRoom';

describe('sidePanelRoom', () => {
  it('lets a side panel take what the person sets on a wide window, its share of a narrow one', () => {
    expect(sidePanelRoom(1920, 320, 260, 0.28)).toEqual({ minWidth: 320, maxWidth: 800 });
    expect(sidePanelRoom(1280, 320, 260, 0.28)).toEqual({ minWidth: 320, maxWidth: 800 });
    // A laptop at 1080: the right (its tools, comments, branches) 302, the left (pages, layers) 240.
    expect(sidePanelRoom(1080, 320, 260, 0.28)).toEqual({ minWidth: 260, maxWidth: 302 });
    expect(sidePanelRoom(1080, 280, 240, 0.22)).toEqual({ minWidth: 240, maxWidth: 240 });
  });
});
