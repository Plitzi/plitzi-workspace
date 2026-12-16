import { describe, expect, it, vi } from 'vitest';

import { activatePanel } from './helpers';

describe('activatePanel', () => {
  it('opens a whole view alone on its side, and a panel beside the others', () => {
    const popupManager = { setActive: vi.fn(), setActiveMany: vi.fn() };

    activatePanel(popupManager, 'settings');
    expect(popupManager.setActiveMany).toHaveBeenCalledWith(['settings'], 'left');
    expect(popupManager.setActive).not.toHaveBeenCalled();

    activatePanel(popupManager, 'reviews');
    expect(popupManager.setActive).toHaveBeenCalledWith('reviews', true);
  });
});
