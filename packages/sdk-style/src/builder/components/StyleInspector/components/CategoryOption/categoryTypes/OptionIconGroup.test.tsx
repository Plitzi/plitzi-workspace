import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import OptionIconGroup from './OptionIconGroup';

const items = [
  { value: 'cover', text: 'Cover', description: 'Fill the element', active: true },
  { value: 'left', icon: 'fa-solid fa-align-left', description: 'Align left' }
];

describe('OptionIconGroup', () => {
  it('is a named group of buttons that say which one is chosen', () => {
    render(<OptionIconGroup name="Size" items={items} />);

    expect(screen.getByRole('group', { name: 'Size' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cover', pressed: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Align left', pressed: false })).toBeTruthy();
  });

  it('gives the value pressed, and none while it shows a token’s', () => {
    const onChange = vi.fn();
    const { rerender } = render(<OptionIconGroup items={items} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Align left' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('left');

    rerender(<OptionIconGroup disabled items={items} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: 'Align left' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
