import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import TestsGate from './TestsGate';
import { FAILING, NO_TESTS, PASSING, PLAYING } from '../../tests/fakeStandings';

describe('the tests beside what they hold back', () => {
  it('says nothing for a space with no tests', () => {
    const { container } = render(<TestsGate standing={NO_TESTS} asking={false} onPlayAgain={vi.fn()} />);

    expect(container.childElementCount).toBe(0);
  });

  it('shows how far they are while they are played, and that they pass, with nothing to do about it', () => {
    const { rerender } = render(
      <TestsGate standing={PLAYING} asking={false} holds="publish" onDespite={vi.fn()} onPlayAgain={vi.fn()} />
    );
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('1');

    rerender(<TestsGate standing={PASSING} asking={false} holds="publish" onDespite={vi.fn()} onPlayAgain={vi.fn()} />);
    expect(screen.getByRole('status').textContent).toBe('Its 2 tests pass.');
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('names what fails, plays it again, and asks why to go on — taken back if they do not', () => {
    const onDespite = vi.fn();
    const onPlayAgain = vi.fn();
    render(
      <TestsGate standing={FAILING} asking={false} holds="merge" onDespite={onDespite} onPlayAgain={onPlayAgain} />
    );
    expect(screen.getByText('Order a coffee')).toBeTruthy();
    expect(screen.getByText('The basket is shown: it is hidden')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(onPlayAgain).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Merge anyway…' }));
    fireEvent.change(screen.getByRole('textbox', { name: /Why go on/u }), { target: { value: 'Closed today' } });
    expect(onDespite).toHaveBeenLastCalledWith('Closed today');

    fireEvent.click(screen.getByRole('button', { name: 'Do not go on' }));
    expect(onDespite).toHaveBeenLastCalledWith('');
  });

  it('only tells how they stand where they hold nothing back', () => {
    render(<TestsGate standing={FAILING} asking={false} hint="Saved either way." onPlayAgain={vi.fn()} />);

    expect(screen.getByText('Saved either way.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /anyway/u })).toBeNull();
  });
});
