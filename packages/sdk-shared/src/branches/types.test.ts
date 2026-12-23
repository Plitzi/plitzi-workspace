import { describe, expect, it } from 'vitest';

import {
  branchNameFrom,
  isBranchName,
  documentsOf,
  isEnvironmentOfASpace,
  placeOfDocuments,
  readWorkingPlace,
  samePlace,
  variablesAt,
  workingPlaceFromHeaders,
  workingPlaceHeaders,
  workingPlaceOf
} from './types';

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

// A place carried as one key ("branch:<name>" where an environment goes) could never say a branch of another
// environment: every surface reads and says the two apart.
describe('a place as a caller writes it', () => {
  it('reads an environment, and a branch of it apart — main when none is said', () => {
    expect(readWorkingPlace({})).toEqual({ ok: true, place: { environment: 'main' } });
    expect(readWorkingPlace({ environment: 'main', branch: 'menu' })).toEqual({
      ok: true,
      place: { environment: 'main', branch: 'menu' }
    });
    expect(readWorkingPlace({ environment: 'production', branch: null })).toEqual({
      ok: true,
      place: { environment: 'production' }
    });
  });

  it('refuses a branch given as an environment, naming the place to write', () => {
    expect(readWorkingPlace({ environment: 'branch:menu' })).toEqual({
      ok: false,
      error: 'A branch is not an environment: name it apart — { environment: "main", branch: "menu" }.'
    });
  });

  it('refuses what is no environment, no branch name, or a branch of an environment none is made from', () => {
    expect(readWorkingPlace({ environment: 'qa' }).ok).toBe(false);
    expect(readWorkingPlace({ branch: 'Spring Menu' }).ok).toBe(false);
    expect(readWorkingPlace({ environment: 'production', branch: 'menu' })).toMatchObject({
      ok: false,
      error: expect.stringContaining('A branch is made from main') as unknown
    });
  });

  it('says a place in two headers, and reads it back — none said, none read', () => {
    const headers = workingPlaceHeaders({ environment: 'main', branch: 'menu' });

    expect(headers).toEqual({ 'x-plitzi-environment': 'main', 'x-plitzi-branch': 'menu' });
    expect(workingPlaceFromHeaders(headers)).toEqual({ ok: true, place: { environment: 'main', branch: 'menu' } });
    expect(workingPlaceFromHeaders({})).toBeUndefined();
  });

  it('tells two places apart by both', () => {
    expect(samePlace({ environment: 'main', branch: 'menu' }, { environment: 'main' })).toBe(false);
    expect(samePlace({ environment: 'main' }, { environment: 'main' })).toBe(true);
  });
});

describe('a stored key read back', () => {
  it('is the place it was kept for, or none for text that is no key — never a guess', () => {
    expect(placeOfDocuments('branch:menu')).toEqual({ environment: 'main', branch: 'menu' });
    expect(placeOfDocuments('production')).toEqual({ environment: 'production' });
    expect(placeOfDocuments('nope')).toBeUndefined();
  });
});

describe('a request’s variables at a place', () => {
  it('carries the place, its branch apart, where the request names none', () => {
    expect(variablesAt({ environment: 'main', branch: 'menu' }, { id: 1 })).toEqual({
      environment: 'main',
      branch: 'menu',
      id: 1
    });
    expect(variablesAt({ environment: 'main' })).toEqual({ environment: 'main' });
  });

  // A request that read the draft from a builder on a branch read the branch once the branch was carried apart.
  it('keeps the place a request names itself — the draft named is the draft', () => {
    expect(variablesAt({ environment: 'main', branch: 'menu' }, { environment: 'main' })).toEqual({
      environment: 'main'
    });
    expect(variablesAt({ environment: 'main', branch: 'menu' }, { environment: null })).toEqual({ environment: null });
  });
});

describe('a branch named in a person’s words', () => {
  it.each([
    ['Menú de Navidad', 'menu-de-navidad'],
    [' spring-menu ', 'spring-menu'],
    ['¡50% -- off!', '50-off'],
    [`${'a'.repeat(39)} words`, 'a'.repeat(39)],
    ['🎄', '']
  ])('%s is %s', (words, name) => {
    expect(branchNameFrom(words)).toBe(name);
    expect(name === '' || isBranchName(name)).toBe(true);
  });
});
