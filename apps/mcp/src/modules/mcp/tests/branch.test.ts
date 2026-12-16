import { describe, expect, it } from 'vitest';

import { buildSpace } from './helpers';
import { applyOperations } from '../tools/apply/dispatch';

describe('an agent on a branch', () => {
  it('writes the design there, and is refused what only the draft keeps — never writing it to the draft', () => {
    const outcome = applyOperations(buildSpace(), { environment: 'main', branch: 'spring-menu' }, [
      { type: 'upsertVariable', name: 'accent', variableType: 'text', value: 'teal' },
      { type: 'upsertDataFile', path: 'menu.json', content: '[]' },
      { type: 'upsertFlag', name: 'beta', value: true }
    ]);

    expect(outcome.changedSchema).toBe(true);
    expect(outcome.changedData).toBe(false);
    expect(outcome.errors.map(error => error.code)).toEqual(['not-on-a-branch', 'not-on-a-branch']);
    expect(outcome.errors[0].hint).toContain('Make it on the draft (leave branch out)');
  });
});
