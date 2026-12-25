import { fireEvent, render, screen } from '@testing-library/react';
import { useCallback, useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import TryField from './TryField';

import type { TryFieldProps } from './TryField';

const onChange = vi.fn();

/** The field over a value its owner keeps, as the test of a task does. */
const Held = ({ param, initial }: { param: TryFieldProps['param']; initial: unknown }) => {
  const [value, setValue] = useState(initial);

  const handleChange = useCallback((name: string, next: unknown) => {
    onChange(name, next);
    setValue(next);
  }, []);

  return <TryField name="field" param={param} value={value} onChange={handleChange} />;
};

const draw = (param: TryFieldProps['param'], initial: unknown = '') => render(<Held param={param} initial={initial} />);
const type = (text: string) => fireEvent.change(screen.getByLabelText('Field'), { target: { value: text } });
const shown = () => screen.getByLabelText<HTMLInputElement>('Field').value;

beforeEach(() => vi.clearAllMocks());

describe('a param of a task, tried', () => {
  it('takes a list a line at a time, the line just started kept while it is empty', () => {
    draw({ type: 'list', label: 'Field' }, []);
    type('rock');
    type('rock\n');
    expect(shown()).toBe('rock\n');
    expect(onChange).toHaveBeenLastCalledWith('field', ['rock']);

    type('rock\n jazz ');
    expect(shown()).toBe('rock\n jazz ');
    expect(onChange).toHaveBeenLastCalledWith('field', ['rock', 'jazz']);
  });

  it('takes element ids with the comma just typed kept', () => {
    draw({ type: 'elements', label: 'Field' }, ['hero']);
    expect(shown()).toBe('hero');
    type('hero,');
    expect(shown()).toBe('hero,');
    type('hero, menu');
    expect(onChange).toHaveBeenLastCalledWith('field', ['hero', 'menu']);
  });

  it('draws a number, which the server hands over as one', () => {
    draw({ type: 'number', label: 'Field', min: 1 }, 5);
    expect(shown()).toBe('5');
    type('12');
    expect(onChange).toHaveBeenLastCalledWith('field', '12');
  });

  it('says a choice has none chosen, never the first as if it were', () => {
    draw({ type: 'select', label: 'Field', options: [{ value: 'a', label: 'First' }] });
    expect(screen.getByRole('option', { name: 'None chosen' })).toBeTruthy();
    expect(shown()).toBe('');

    type('a');
    expect(onChange).toHaveBeenLastCalledWith('field', 'a');
    expect(screen.queryByRole('option', { name: 'None chosen' })).toBeNull();
  });

  it('hands a switch over as true or false', () => {
    draw({ type: 'boolean', label: 'Field' }, false);
    fireEvent.click(screen.getByLabelText('Field'));
    expect(onChange).toHaveBeenLastCalledWith('field', true);
  });
});
