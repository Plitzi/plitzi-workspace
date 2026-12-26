import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PlayingAll from './PlayingAll';
import TestStudioContext from '../../studio/TestStudioContext';

import type { StepPlay, TestStudioValue } from '../../studio/TestStudioContext';
import type { E2eStep } from '@plitzi/sdk-shared';

vi.mock('@plitzi/sdk-shared/store', () => ({ useBuilderStore: () => [{}] }));

vi.mock('../CanvasPane', () => ({ default: () => null }));

const steps: E2eStep[] = [
  { kind: 'click', element: 'a' },
  { kind: 'click', element: 'b' }
];
const tests = { e2e: ['one', 'two', 'three'].map(id => ({ id, title: id, page: 'home', steps })) };

/** The studio as the tests are played: `at` is the one playing, those before it have passed. */
const studio = (at: number, plays: StepPlay[] = [{ state: 'running' }]) =>
  ({
    tests,
    allPictures: {},
    stepPlays: { [tests.e2e[at].id]: plays },
    states: Object.fromEntries(
      tests.e2e.map(({ id }, index) => [
        id,
        index < at
          ? { state: 'passed', ms: 1, steps: 2 }
          : index === at
            ? { state: 'playing', played: 0 }
            : { state: 'queued' }
      ])
    ),
    stop: vi.fn()
  }) as unknown as TestStudioValue;

const Area = ({ value }: { value: TestStudioValue }) => {
  const [expanded, setExpanded] = useState<string>();

  return (
    <TestStudioContext value={value}>
      <PlayingAll
        externalStyle=""
        expanded={expanded}
        onExpand={id => setExpanded(was => (was === id ? undefined : id))}
      />
    </TestStudioContext>
  );
};

const open = () => screen.queryAllByRole('list', { name: /^Steps of/ }).map(list => list.getAttribute('aria-label'));

describe('the tests played in turn', () => {
  const scrolled = vi.fn();

  beforeEach(() => {
    scrolled.mockClear();
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled(this.textContent);
    };
  });

  it('opens the one being played, closes it as it ends, and goes down with it', () => {
    const { rerender } = render(<Area value={studio(0)} />);
    expect(open()).toEqual(['Steps of one']);

    scrolled.mockClear();
    rerender(<Area value={studio(1)} />);
    expect(open()).toEqual(['Steps of two']);
    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled.mock.calls[0][0]).toMatch(/^two/);

    // Its second step reached: kept in sight.
    rerender(<Area value={studio(1, [{ state: 'passed', ms: 1 }, { state: 'running' }])} />);
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it('stays closed once closed by hand, until pressed again', () => {
    render(<Area value={studio(0)} />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: /^one/ })));
    expect(open()).toEqual([]);

    act(() => void fireEvent.click(screen.getByRole('button', { name: /^one/ })));
    expect(open()).toEqual(['Steps of one']);
  });

  it('leaves the list where it is while the person reads another', () => {
    const { rerender } = render(<Area value={studio(1)} />);
    act(() => void fireEvent.click(screen.getByRole('button', { name: /^one/ })));
    scrolled.mockClear();

    rerender(<Area value={studio(2)} />);
    expect(open()).toEqual(['Steps of one', 'Steps of three']);
    expect(scrolled).not.toHaveBeenCalled();
  });
});
