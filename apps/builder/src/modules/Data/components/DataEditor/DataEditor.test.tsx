import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import DataEditor from './DataEditor';

vi.mock('@plitzi/plitzi-ui/CodeMirror', () => ({ default: ({ value }: { value: string }) => <pre>{value}</pre> }));

const drawn = (value: string, problem?: string) => {
  const onChange = vi.fn();
  render(
    <DataEditor file="cities.json" value={value} modified={false} problem={problem} theme="light" onChange={onChange} />
  );

  return onChange;
};

describe('the Format button of a data file', () => {
  it('lays out a file written on one line', () => {
    const onChange = drawn('[{"id":1}]');

    fireEvent.click(screen.getByRole('button', { name: 'Format' }));

    expect(onChange).toHaveBeenCalledWith('[\n  {\n    "id": 1\n  }\n]\n');
  });

  it('has nothing to do on one laid out already, and on one that is not JSON yet', () => {
    drawn('[\n  1\n]\n');
    drawn('[1,', 'Unexpected end');

    screen
      .getAllByRole('button', { name: 'Format' })
      .forEach(button => expect(button).toHaveProperty('disabled', true));
  });
});
