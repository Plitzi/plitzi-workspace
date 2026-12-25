import { describe, expect, it, vi } from 'vitest';

import { activatePanel } from './helpers';

import type { PopupInstance } from '@plitzi/plitzi-ui/Popup';

const PANEL: PopupInstance = {
  id: '',
  component: undefined,
  active: true,
  placementSettings: {},
  settings: { title: '' }
};

const manager = (placement: 'left' | 'right' | 'floating', active: string[] = []) => ({
  getAll: () => ({ left: [], right: active.map(id => ({ ...PANEL, id })), floating: [] }),
  getPlacement: () => placement,
  setActive: vi.fn(),
  setActiveMany: vi.fn()
});

describe('activatePanel', () => {
  it('opens a whole view on the left, and a panel in place of what its side showed', () => {
    const popupManager = manager('right');

    activatePanel(popupManager, 'settings');
    expect(popupManager.setActiveMany).toHaveBeenCalledWith(['settings'], 'left');

    activatePanel(popupManager, 'reviews');
    expect(popupManager.setActiveMany).toHaveBeenLastCalledWith(['reviews'], 'right');
    expect(popupManager.setActive).not.toHaveBeenCalled();
  });

  it('leaves alone the ones on show beside it', () => {
    const popupManager = manager('right', ['element-tools', 'comments']);

    activatePanel(popupManager, 'comments');
    expect(popupManager.setActiveMany).not.toHaveBeenCalled();
  });

  it('brings up a panel made a window where it is', () => {
    const popupManager = manager('floating');

    activatePanel(popupManager, 'reviews');
    expect(popupManager.setActive).toHaveBeenCalledWith('reviews', true);
    expect(popupManager.setActiveMany).not.toHaveBeenCalled();
  });
});
