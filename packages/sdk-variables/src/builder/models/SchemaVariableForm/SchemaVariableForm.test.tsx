import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import SchemaVariableForm, { asVariableValue } from './SchemaVariableForm';

/** A variable is saved as its type holds it: the form edited a number as text and saved "5", a switch's state too. */
describe('asVariableValue', () => {
  it('gives each type its own kind of value', () => {
    expect(asVariableValue('number', '5')).toBe(5);
    expect(asVariableValue('number', '-2.5')).toBe(-2.5);
    expect(asVariableValue('switch', true)).toBe(true);
    expect(asVariableValue('checkbox', 'false')).toBe(false);
    expect(asVariableValue('text', 'Hello')).toBe('Hello');
    expect(asVariableValue('color', '#3e6a39')).toBe('#3e6a39');
  });
});

describe('SchemaVariableForm', () => {
  it('opens a switch on its state, its track at its own size', () => {
    const on = render(<SchemaVariableForm name="beta" type="switch" value />);
    const input = on.container.querySelector<HTMLInputElement>('input[type="checkbox"][name="value"]');

    expect(input?.checked).toBe(true);
    // The row's width given to the track drew it 0 px wide, under its label.
    expect(input?.parentElement?.className).not.toContain('w-full');
  });

  it('opens a number as its text', () => {
    const number = render(<SchemaVariableForm name="age" type="number" value={5} />);

    expect([...number.container.querySelectorAll('input')].map(input => input.value)).toContain('5');
  });
});
