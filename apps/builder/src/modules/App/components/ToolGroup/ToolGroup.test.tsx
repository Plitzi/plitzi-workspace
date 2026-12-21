import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ToolGroup, { ToolButton } from '.';

describe('ToolGroup', () => {
  it('names the group and each button, an SVG one too', () => {
    const { getByRole } = render(
      <ToolGroup label="History">
        <ToolButton title="Undo" icon="fa-solid fa-rotate-left" />
        <ToolButton title="Outlines">
          <svg />
        </ToolButton>
      </ToolGroup>
    );

    expect(getByRole('group', { name: 'History' })).toBeTruthy();
    expect(getByRole('button', { name: 'Undo' })).toBeTruthy();
    expect(getByRole('button', { name: 'Outlines' })).toBeTruthy();
  });

  it('presses, unless it is disabled', () => {
    const press = vi.fn();
    const { getByRole, rerender } = render(<ToolButton title="Undo" onClick={press} />);
    fireEvent.click(getByRole('button'));
    rerender(<ToolButton title="Undo" disabled onClick={press} />);
    fireEvent.click(getByRole('button'));

    expect(press).toHaveBeenCalledTimes(1);
  });

  it('says it is on only when it is one that can be', () => {
    const { getByRole, rerender } = render(<ToolButton title="Grid" />);
    expect(getByRole('button').hasAttribute('aria-pressed')).toBe(false);

    rerender(<ToolButton title="Grid" active />);
    expect(getByRole('button').getAttribute('aria-pressed')).toBe('true');
  });
});
