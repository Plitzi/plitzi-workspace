import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import ItemsField from './ItemsField';

const MENU = [
  { name: 'Eggs', price: '€9' },
  { name: 'Toast', price: '€7' }
];

const Editor = ({ onItems }: { onItems: (items: unknown[]) => void }) => {
  const [items, setItems] = useState<unknown[]>(MENU);

  const handleChange = (next: unknown[]) => {
    setItems(next);
    onItems(next);
  };

  return <ItemsField items={items} onChange={handleChange} />;
};

describe('a list’s items, written in its settings', () => {
  it('names each item, and writes one field of the one opened', () => {
    const onItems = vi.fn();
    render(<Editor onItems={onItems} />);

    fireEvent.click(screen.getByRole('button', { name: 'Toast' }));
    fireEvent.change(screen.getByLabelText('Price'), { target: { value: '€8' } });

    expect(onItems).toHaveBeenLastCalledWith([MENU[0], { name: 'Toast', price: '€8' }]);
  });

  it('adds an empty one, opened to be written', () => {
    const onItems = vi.fn();
    render(<Editor onItems={onItems} />);

    fireEvent.click(screen.getByRole('button', { name: 'Add item' }));

    expect(onItems).toHaveBeenLastCalledWith([...MENU, { name: '', price: '' }]);
    expect(screen.getByRole('button', { name: 'Item 3' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('moves, copies and removes the one opened', () => {
    const onItems = vi.fn();
    render(<Editor onItems={onItems} />);
    fireEvent.click(screen.getByRole('button', { name: 'Eggs' }));

    fireEvent.click(screen.getByRole('button', { name: 'Move down' }));
    expect(onItems).toHaveBeenLastCalledWith([MENU[1], MENU[0]]);

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(onItems).toHaveBeenLastCalledWith([MENU[1], MENU[0], MENU[0]]);

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onItems).toHaveBeenLastCalledWith([MENU[1], MENU[0]]);
  });

  it('says where bound items come from, and writes none', () => {
    render(<ItemsField items={MENU} boundTo="apiContainer_menu.data.dishes" onChange={vi.fn()} />);

    expect(screen.getByText('apiContainer_menu.data.dishes')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
