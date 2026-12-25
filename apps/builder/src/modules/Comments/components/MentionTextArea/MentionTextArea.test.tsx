import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import MentionTextArea from './MentionTextArea';
import WithComments from '../../tests/WithComments';

const people = [
  { userId: 7, name: 'Ana' },
  { userId: 8, name: 'Andrés' },
  { userId: 9, name: 'Bruno' }
];

const Held = () => {
  const [value, setValue] = useState('');

  return <MentionTextArea rows={2} aria-label="Comment" value={value} onChange={setValue} />;
};

const draw = () =>
  render(
    <WithComments value={{ people }}>
      <Held />
    </WithComments>
  );
const field = () => screen.getByLabelText<HTMLTextAreaElement>('Comment');
const write = (value: string) => fireEvent.change(field(), { target: { value } });
/** Presses it: whether the field was left to do its own with the key. */
const press = (key: string) => {
  let left = true;
  act(() => {
    left = fireEvent.keyDown(field(), { key });
  });

  return left;
};
const picked = () => screen.getAllByRole('option').find(option => option.getAttribute('aria-selected') === 'true');

describe('naming someone in a comment', () => {
  it('goes round the people offered with the arrows, and writes the one picked', () => {
    draw();
    write('Ask @an');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    press('ArrowUp');
    expect(picked()?.textContent).toContain('Andrés');
    press('ArrowDown');
    expect(picked()?.textContent).toContain('Ana');

    press('ArrowDown');
    expect(press('Enter')).toBe(false);
    expect(field().value).toBe('Ask @Andrés ');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('leaves the name as words on Escape, and offers again at the next @', () => {
    draw();
    write('@an');
    press('Escape');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(field().value).toBe('@an');

    write('@an and @br');
    expect(screen.getAllByRole('option')).toHaveLength(1);
  });

  it('leaves the keys to the field when nobody is offered', () => {
    draw();
    write('Hello');
    expect(press('Enter')).toBe(true);
    expect(press('Tab')).toBe(true);
  });
});
