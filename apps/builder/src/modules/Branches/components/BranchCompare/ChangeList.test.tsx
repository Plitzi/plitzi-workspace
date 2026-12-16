import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ChangeList from './ChangeList';

/** Beside a comparison, what the branch changes — the styles and variables that outline nothing too — opened on asking. */
describe('ChangeList', () => {
  it('says how many, and opens to each, a line each', () => {
    render(<ChangeList lines={['Changed token “leaf”', 'Added class “card”']} />);
    const toggle = screen.getByRole('button', { name: 'What it changes: 2 changes' });

    expect(screen.queryByText('Changed token “leaf”')).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual([
      'Changed token “leaf”',
      'Added class “card”'
    ]);
  });

  it('says nothing when the branch changes nothing', () => {
    const { container } = render(<ChangeList lines={[]} />);

    expect(container.textContent).toBe('');
  });
});
