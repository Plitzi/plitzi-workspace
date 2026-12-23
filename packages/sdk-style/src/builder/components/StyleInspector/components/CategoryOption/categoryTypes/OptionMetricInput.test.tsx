import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import OptionMetricInput from './OptionMetricInput';

afterEach(cleanup);

describe('a measure of the Style tab', () => {
  // A space written in code or by an agent keeps `opacity: 1` as a number.
  it('shows a value kept as a number', () => {
    render(<OptionMetricInput name="Opacity" value={1} units={[]} />);

    expect(screen.getByRole<HTMLInputElement>('textbox', { name: 'Opacity' }).value).toBe('1');
  });
});
