import { describe, expect, it } from 'vitest';

import { documentsOf, isEnvironmentOfASpace, workingPlaceOf } from './types';

// A branch is made from an environment, never one of them: `branch:<name>` is where its documents are kept alone.
describe('a working place and where its documents are kept', () => {
  it('says a branch’s documents as the branch, of main, and back', () => {
    expect(workingPlaceOf('branch:spring-menu')).toEqual({ environment: 'main', branch: 'spring-menu' });
    expect(documentsOf({ environment: 'main', branch: 'spring-menu' })).toBe('branch:spring-menu');
  });

  it('says an environment’s documents as the environment alone, and back', () => {
    expect(workingPlaceOf('production')).toEqual({ environment: 'production' });
    expect(documentsOf({ environment: 'main' })).toBe('main');
  });
});

describe('an environment of a space', () => {
  it('is the draft or one a version is kept in, never a branch', () => {
    expect(['main', 'production', 'branch:x', 'nope'].map(isEnvironmentOfASpace)).toEqual([true, true, false, false]);
  });
});
