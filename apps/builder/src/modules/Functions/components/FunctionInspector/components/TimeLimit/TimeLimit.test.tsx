import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import TimeLimit from './TimeLimit';
import { TIME_LIMIT } from '../../../../helpers';

const onChange = vi.fn();
const slider = () => screen.getByLabelText<HTMLInputElement>('CPU per run');

beforeEach(() => vi.clearAllMocks());

describe('the time a task may use', () => {
  it('is written once the thumb is let go, never while it is dragged', () => {
    render(<TimeLimit ms={TIME_LIMIT.min} asked={false} onChange={onChange} />);
    fireEvent.change(slider(), { target: { value: '300' } });
    fireEvent.change(slider(), { target: { value: '400' } });
    expect(screen.getByText('400 ms')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.pointerUp(slider());
    expect(onChange).toHaveBeenCalledExactlyOnceWith(400);
  });

  it('follows the code when it is written there', () => {
    const { rerender } = render(<TimeLimit ms={250} asked onChange={onChange} />);
    fireEvent.change(slider(), { target: { value: '400' } });
    rerender(<TimeLimit ms={500} asked onChange={onChange} />);
    expect(slider().value).toBe('500');

    fireEvent.click(screen.getByRole('button', { name: 'Use default' }));
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('says a limit past the slider was set in the code, and why it cannot be changed now', () => {
    const { rerender } = render(<TimeLimit ms={5000} asked onChange={onChange} />);
    expect(screen.getByText(/above the maximum of the slider/)).toBeTruthy();

    rerender(<TimeLimit ms={5000} asked disabledReason="Reading the code…" onChange={onChange} />);
    expect(slider().disabled).toBe(true);
    expect(screen.getByText('Reading the code…')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Use default' })).toBeNull();
  });
});
