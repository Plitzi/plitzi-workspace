import { describe, expect, it, vi } from 'vitest';

import { getPopups } from './panelPopups';
import { isFullViewId } from '../panels';

// The panels' own modules are not what is under test: only which entries the sidebar has, and how each opens.
vi.mock('@plitzi/sdk-style', async importOriginal => ({
  ...(await importOriginal<typeof import('@plitzi/sdk-style')>()),
  StyleAdvanceEditor: () => null
}));
vi.mock('@pmodules/Builder/components/BuilderTree', () => ({ default: () => null }));
vi.mock('@pmodules/Elements', () => ({ default: () => null }));
vi.mock('@pmodules/Flags', () => ({ default: () => null }));
vi.mock('@pmodules/Fonts', () => ({ default: () => null }));
vi.mock('@pmodules/Resources', () => ({ default: () => null }));
vi.mock('@pmodules/StateManager/StateManager', () => ({ default: () => null }));
vi.mock('@pmodules/Usages', () => ({ default: () => null }));
vi.mock('@pmodules/Variables', () => ({ default: () => null }));
vi.mock('../components/AppDirectory', () => ({ default: () => null }));

describe('getPopups', () => {
  // What takes the canvas's place comes after everything that opens beside it: the rail keeps it at its foot.
  it('gives the sidebar one entry per subject — what builds, what styles, what helps, then the whole views — the settings last', () => {
    const { left } = getPopups({});

    expect(left.map(popup => popup.id)).toEqual([
      'elements',
      'layerManager',
      'pages',
      'assets',
      'variables',
      'advanceStyle',
      'stateManager',
      'usages',
      'map',
      'sketches',
      'tests',
      'server',
      'handover',
      'settings'
    ]);
    expect(left.filter(popup => popup.placementSettings?.left?.multi === false).map(popup => popup.id)).toEqual([
      'map',
      'sketches',
      'tests',
      'server',
      'handover',
      'settings'
    ]);
    expect(left.filter(popup => isFullViewId(popup.id)).every(popup => popup.component === undefined)).toBe(true);
  });

  // A role is offered the panels it may use — a content editor its files and the space's map, nothing else.
  it('offers a role only the panels it may use', () => {
    const contentOnly = (permission: string) => ['spaceView', 'spaceContent'].includes(permission);
    const { left } = getPopups({ may: contentOnly });

    // The server panel stays for its data, the content's — its sections of code are the code's (ContainerServer).
    expect(left.map(popup => popup.id)).toEqual(['layerManager', 'pages', 'assets', 'usages', 'map', 'server']);
    expect(getPopups({ may: permission => permission === 'spaceView' }).left.map(popup => popup.id)).toEqual([
      'layerManager',
      'pages',
      'usages',
      'map'
    ]);
  });

  it('opens what was open, and ignores an id an older builder kept', () => {
    const { left } = getPopups({ activeIds: ['variables', 'history', 'assistant'] });

    expect(left.filter(popup => popup.active).map(popup => popup.id)).toEqual(['variables']);
    expect(isFullViewId('history')).toBe(false);
  });
});
