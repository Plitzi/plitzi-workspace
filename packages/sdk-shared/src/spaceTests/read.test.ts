import { describe, expect, it } from 'vitest';

import { isTestsGateCode, isTestsStanding, standingLine, testsHold } from './read';

import type { TestsStanding } from './types';

const standing = (over: Partial<TestsStanding> = {}): TestsStanding => ({
  state: 'passed',
  total: 3,
  journeys: 2,
  played: 2,
  failures: [],
  ...over
});

describe('how a space’s tests stand', () => {
  it('lets go on with no tests, or with all of them passing, and with nothing else', () => {
    expect((['none', 'passed'] as const).every(state => testsHold({ state }))).toBe(true);
    expect((['unplayed', 'playing', 'failed', 'notRun'] as const).some(state => testsHold({ state }))).toBe(false);
  });

  it('is said in a line', () => {
    expect(standingLine(standing())).toBe('Its 3 tests pass.');
    expect(standingLine(standing({ total: 1 }))).toBe('Its test passes.');
    expect(standingLine(standing({ state: 'playing', played: 1 }))).toBe('Its tests are being played: 1 of 2.');
    expect(standingLine(standing({ state: 'failed', failures: [{ id: 'a', title: 'Book', said: 'x' }] }))).toBe(
      '1 test of 3 does not pass.'
    );
    expect(standingLine(standing({ state: 'notRun', notRun: 'no browser' }))).toBe(
      'Its tests could not be played: no browser'
    );
  });

  it('is told from anything else', () => {
    expect(isTestsStanding(standing())).toBe(true);
    expect(isTestsStanding({ state: 'maybe', failures: [] })).toBe(false);
    expect(isTestsStanding(undefined)).toBe(false);
    expect(isTestsGateCode('SPACE_TESTS_FAILED')).toBe(true);
    expect(isTestsGateCode('SPACE_INVALID')).toBe(false);
  });
});
