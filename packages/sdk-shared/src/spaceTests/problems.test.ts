import { describe, expect, it } from 'vitest';

import { failuresOfProblems, parseTestProblem } from './problems';

describe('what is wrong with a test as written', () => {
  it('is taken apart: the test, the step, and what is wrong as a sentence', () => {
    expect(parseTestProblem('e2e test "orders", step 2 (click): no element "add"')).toEqual({
      kind: 'e2e',
      id: 'orders',
      step: '2',
      said: 'No element "add".'
    });
    expect(parseTestProblem('the tests could not be read')).toBeUndefined();
  });

  it('is said once for each test, by its title, with all that is wrong with it', () => {
    const tests = { e2e: [{ id: 'orders', title: 'Orders a loaf', page: '/', steps: [] }] };

    expect(
      failuresOfProblems(
        [
          'e2e test "orders", step 1 (click): no element "add"',
          'e2e test "orders", step 3 (click): no element "add"',
          'unit test "badge": no element "count"',
          'test account "a b": an id is letters'
        ],
        tests
      )
    ).toEqual([
      { id: 'orders', title: 'Orders a loaf', said: 'Step 1: No element "add". Step 3: No element "add".' },
      { id: 'badge', title: 'badge', said: 'No element "count".' },
      { title: 'The tests', said: 'test account "a b": an id is letters' }
    ]);
  });
});
