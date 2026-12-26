import { act } from '@testing-library/react';

import type { TestsStanding } from '@plitzi/sdk-shared/spaceTests';

export const NO_TESTS: TestsStanding = { state: 'none', total: 0, journeys: 0, played: 0, failures: [] };

export const PASSING: TestsStanding = { state: 'passed', total: 2, journeys: 2, played: 2, failures: [] };

export const PLAYING: TestsStanding = { ...PASSING, state: 'playing', played: 1 };

export const FAILING: TestsStanding = {
  ...PASSING,
  state: 'failed',
  failures: [{ id: 'order', title: 'Order a coffee', said: 'The basket is shown: it is hidden' }]
};

export type Mutate = (name: string, variables: Record<string, unknown>, unwrap: boolean) => Promise<unknown>;

/**
 * The network as far as what waits for the space's tests reads it: `SpaceTestsStanding` answered with `standing`,
 * whatever else is asked passed on to `mutate`, and `hear` says a standing on the space's channel as they are played.
 */
export const fakeStandings = (mutate: Mutate = () => Promise.resolve({})) => {
  const listeners = new Set<(payload: { print: string; standing: TestsStanding }) => void>();
  const fake = {
    standing: NO_TESTS,
    followers: [] as string[],
    /** The variables of every time they were asked. */
    asked: [] as Record<string, unknown>[],
    hear: (standing: TestsStanding, print = 'asked') =>
      act(() => listeners.forEach(listener => listener({ print, standing }))),
    reset: () => {
      fake.standing = NO_TESTS;
      fake.followers = [];
      fake.asked = [];
    },
    network: {
      mutate: (name: string, variables: Record<string, unknown>, unwrap: boolean): Promise<unknown> => {
        if (name !== 'SpaceTestsStanding') {
          return mutate(name, variables, unwrap);
        }

        fake.asked.push(variables);

        return Promise.resolve({ result: { print: 'asked', standing: fake.standing, followers: fake.followers } });
      },
      subscriptionManager: {
        subscribe: (_event: string, listener: (payload: { print: string; standing: TestsStanding }) => void) => {
          listeners.add(listener);

          return () => listeners.delete(listener);
        }
      }
    }
  };

  return fake;
};
