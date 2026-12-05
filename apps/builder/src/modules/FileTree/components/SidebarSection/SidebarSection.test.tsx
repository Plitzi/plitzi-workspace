import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import SidebarSection from './SidebarSection';

describe('a sidebar section', () => {
  it('folds and unfolds by its title when collapsible, still saying how many it holds', () => {
    render(
      <SidebarSection collapsible title="Tasks" count={32}>
        <span>A task</span>
      </SidebarSection>
    );
    const title = screen.getByRole('button', { name: /Tasks/ });

    expect(title.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(title);
    expect(screen.queryByText('A task')).toBeNull();
    expect(title.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('32')).toBeDefined();
    fireEvent.click(title);
    expect(screen.getByText('A task')).toBeDefined();
  });

  it('is a plain title otherwise, its rows always shown', () => {
    render(
      <SidebarSection title="Files">
        <span>index.ts</span>
      </SidebarSection>
    );

    expect(screen.queryByRole('button', { name: /Files/ })).toBeNull();
    expect(screen.getByText('index.ts')).toBeDefined();
  });
});
