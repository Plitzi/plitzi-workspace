import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import HeaderMenu from './HeaderMenu';

const draw = (onSelect = vi.fn()) =>
  render(
    <div>
      <HeaderMenu
        id="more"
        label="More for autumn"
        trigger="⋯"
        triggerClassName=""
        align="end"
        sections={[{ items: [{ id: 'share', label: 'Share with a client…', onSelect }] }]}
      />
      <p>Elsewhere</p>
    </div>
  );

describe('HeaderMenu', () => {
  // Drawn inside a side panel, it was clipped by it and covered by the panel under it.
  it('is drawn on the window, and choosing an item closes it', () => {
    const onSelect = vi.fn();
    const { container } = draw(onSelect);
    fireEvent.click(screen.getByRole('button', { name: 'More for autumn' }));

    const menu = screen.getByRole('menu', { name: 'More for autumn' });
    expect(container.contains(menu)).toBe(false);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Share with a client…' }));
    expect(onSelect).toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes on a press outside — in the canvas’s frame too, seen as the window losing focus', () => {
    draw();
    fireEvent.click(screen.getByRole('button', { name: 'More for autumn' }));
    fireEvent.pointerDown(screen.getByText('Elsewhere'));
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'More for autumn' }));
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('stays open on a press inside it', () => {
    draw();
    fireEvent.click(screen.getByRole('button', { name: 'More for autumn' }));
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'Share with a client…' }));

    expect(screen.getByRole('menu')).toBeTruthy();
  });

  // Opened from a card low in a side panel, it ran off the bottom of the window.
  it('opens above its button when it would run off the bottom of the window', () => {
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(150);
    const innerHeight = window.innerHeight;
    window.innerHeight = 600;
    draw();
    const button = screen.getByRole('button', { name: 'More for autumn' });
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 900, y: 540, width: 24, height: 24 })
    );

    fireEvent.click(button);

    const menu = screen.getByRole('menu');
    expect(menu.style.bottom).toBe(`${String(600 - 540 + 6)}px`);
    expect(menu.style.top).toBe('');
    window.innerHeight = innerHeight;
    height.mockRestore();
  });
});
