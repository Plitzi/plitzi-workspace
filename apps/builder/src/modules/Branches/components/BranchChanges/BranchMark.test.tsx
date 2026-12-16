import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import BranchChangesContext from './BranchChangesContext';
import BranchMark from './BranchMark';
import { panelsChanged } from '../../helpers';

/** Working on a branch, the sidebar marks where its work is: each panel that holds some of what it changes. */
describe('BranchMark', () => {
  const marked = (panel: string, panels: ReadonlySet<string>) =>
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

  // The sidebar's icon clones what it holds with its click and its role: the mark keeps them, or its panel never opens.
  it('keeps what the sidebar gives its icon — its click, its role, its size', () => {
    let clicked = 0;
    const { container } = render(
      <BranchChangesContext value={{ panels: new Set() }}>
        <BranchMark panel="pages" role="button" className="h-[1em] w-[1em]" onClick={() => (clicked += 1)}>
          <i className="fa-solid fa-file" />
        </BranchMark>
      </BranchChangesContext>
    );
    const root = container.querySelector('[role="button"]') as HTMLElement;
    root.click();

    expect(clicked).toBe(1);
    expect(root.className).toContain('h-[1em]');
  });

  it('reads each kind as the panel that holds it', () => {
    expect([...panelsChanged(['selector', 'font', 'file', 'setting'])].sort()).toEqual([
      'advanceStyle',
      'assets',
      'server',
      'settings'
    ]);
  });
});
