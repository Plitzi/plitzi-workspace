import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import JobRun from './JobRun';

import type { JobRunProps } from './JobRun';
import type { SpaceJob } from '@plitzi/sdk-shared';

const onControl = vi.fn<JobRunProps['onControl']>();
const job = (extra: Partial<SpaceJob> = {}): SpaceJob => ({
  id: 'job-1',
  environment: 'main',
  status: 'running',
  attempts: 1,
  maxAttempts: 3,
  dueAt: 1,
  createdAt: 1,
  updatedAt: 1,
  kind: 'function',
  name: 'import',
  ...extra
});
const draw = (extra?: Partial<SpaceJob>) => render(<JobRun job={job(extra)} onControl={onControl} />);
const controls = () => screen.queryAllByRole('button').map(button => button.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  onControl.mockResolvedValue(undefined);
});

describe('one run of a job', () => {
  it('says how far it got, who started it and what it ran', () => {
    draw({ progress: 0.426, step: 'Reading page 3', startedBy: 'ana', activeMs: 5000 });
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('43');
    expect(screen.getByText('43% · Reading page 3')).toBeTruthy();
    expect(screen.getByText(/by ana · attempt 1 of 3 · ran 5/)).toBeTruthy();
  });

  // The API answers what is not there as null: no progress is not 0%.
  it('draws no progress for one that said none', () => {
    draw({ progress: null, step: null, startedBy: null, activeMs: null, error: null });
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/^by /)).toBeNull();
  });

  it.each<[string, Partial<SpaceJob>, string[]]>([
    ['one moving', {}, ['Pause', 'Cancel']],
    ['one paused', { status: 'paused' }, ['Resume', 'Cancel']],
    ['one done', { status: 'succeeded' }, ['Run again']]
  ])('offers what %s takes', (_which, extra, offered) => {
    draw(extra);
    expect(controls()).toEqual(offered);
  });

  it('holds its controls while the queue answers, and says why nothing changed', async () => {
    let answer: (refusal?: string) => void = () => undefined;
    onControl.mockImplementation(() => new Promise(resolve => (answer = resolve)));
    draw();
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(onControl).toHaveBeenCalledWith('job-1', 'pause');
    expect(screen.getAllByRole<HTMLButtonElement>('button').every(button => button.disabled)).toBe(true);

    await act(async () => {
      answer('It finished before it could be paused.');
      await Promise.resolve();
    });
    expect(screen.getByText('It finished before it could be paused.')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Pause' }).disabled).toBe(false);
  });

  it('says what it was asked and has not done yet', () => {
    const { rerender } = draw({ pauseRequested: true });
    expect(screen.getByText('Pausing after its next save…')).toBeTruthy();
    rerender(<JobRun job={job({ pauseRequested: true, cancelRequested: true })} onControl={onControl} />);
    expect(screen.getByText('Stopping…')).toBeTruthy();
  });
});
