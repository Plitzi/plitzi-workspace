import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import BranchChangesContext from './BranchChangesContext';
import BranchMark from './BranchMark';
import { panelsChanged } from '../../helpers';

import type { PanelId } from '@pmodules/App/panels';

/** Working on a branch, the sidebar marks where its work is: each panel that holds some of what it changes. */
describe('BranchMark', () => {
  const marked = (panel: PanelId, panels: ReadonlySet<PanelId>) =>
    render(
      <BranchChangesContext value={{ panels }}>
        <BranchMark panel={panel}>
          <i className="fa-solid fa-file" />
        </BranchMark>
      </BranchChangesContext>
    ).container.querySelector('[data-branch-changed]');

  it('marks a panel the branch changes something of, and no other', () => {
    const panels = panelsChanged(['token', 'element']);

    expect(marked('variables', panels)).toBeTruthy();
    expect(marked('pages', panels)).toBeTruthy();
    expect(marked('layerManager', panels)).toBeTruthy();
    expect(marked('advanceStyle', panels)).toBeNull();
    expect(marked('assets', new Set())).toBeNull();
  });

  // The sidebar's icon clones what it holds with its click, its role and its size: the mark keeps them, or its panel
  // never opens — the button's size, not the `1em` it gives a glyph, which made every marked icon a 16 px button.
  it('keeps what the sidebar gives its icon — its click, its role, the button’s size', () => {
    let clicked = 0;
    const { container } = render(
      <BranchChangesContext value={{ panels: new Set() }}>
        <BranchMark panel="pages" role="button" className="h-8 h-[1em] w-8 w-[1em] p-1" onClick={() => (clicked += 1)}>
          <i className="fa-solid fa-file" />
        </BranchMark>
      </BranchChangesContext>
    );
    const root = container.querySelector('[role="button"]') as HTMLElement;
    root.click();

    expect(clicked).toBe(1);
    expect(root.className.split(' ')).toEqual(expect.arrayContaining(['h-8', 'w-8', 'p-1']));
    expect(root.className).not.toContain('[1em]');
  });

  it('reads each kind as the panel that holds it', () => {
    // A class is edited in the style inspector (Tools): the Custom CSS's custom CSS is a setting, the draft's.
    expect([...panelsChanged(['selector', 'font', 'file', 'setting'])].sort()).toEqual([
      'assets',
      'element-tools',
      'server',
      'settings'
    ]);
  });
});
