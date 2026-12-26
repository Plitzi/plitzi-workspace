import { TESTS_GATE_CODES, TESTS_STANDING_STATES } from './types';
import { isRecord } from '../helpers/isRecord';

import type { TestsGateCode, TestsStanding } from './types';

export const isTestsStanding = (value: unknown): value is TestsStanding =>
  isRecord(value) && TESTS_STANDING_STATES.some(state => state === value.state) && Array.isArray(value.failures);

export const isTestsGateCode = (value: unknown): value is TestsGateCode =>
  TESTS_GATE_CODES.some(code => code === value);

/** Whether nothing of the tests stands in the way: there are none, or they all pass. */
export const testsHold = ({ state }: Pick<TestsStanding, 'state'>): boolean => state === 'none' || state === 'passed';

const counted = (count: number): string => (count === 1 ? '1 test' : `${String(count)} tests`);

/** How the tests stand, in a line: what a version, a publish and a merge say of them. */
export const standingLine = ({ state, total, journeys, played, failures, notRun }: TestsStanding): string => {
  switch (state) {
    case 'none':
      return 'This space has no tests.';
    case 'unplayed':
      return 'Its tests have not been played on this yet.';
    case 'playing':
      return `Its tests are being played: ${String(played)} of ${String(journeys)}.`;
    case 'passed':
      return total === 1 ? 'Its test passes.' : `Its ${String(total)} tests pass.`;
    case 'failed':
      return `${counted(failures.length)} of ${String(Math.max(total, failures.length))} ${failures.length === 1 ? 'does' : 'do'} not pass.`;
    case 'notRun':
      return `Its tests could not be played: ${notRun ?? 'the server did not say why'}`;
  }
};
