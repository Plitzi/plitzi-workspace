import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import SlowStart, { SLOW_START_MS } from './SlowStart';

describe('SlowStart', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('draws nothing while a space opens as it should, then says that it takes long and offers a reload', () => {
    render(<SlowStart />);
    act(() => void vi.advanceTimersByTime(SLOW_START_MS - 1));
    expect(screen.queryByRole('status')).toBeNull();

    act(() => void vi.advanceTimersByTime(1));
    expect(screen.getByText('Your space is taking long to open')).toBeDefined();
    expect(screen.getByText('Reload')).toBeDefined();
  });
});
