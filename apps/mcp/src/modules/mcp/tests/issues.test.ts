import { describe, expect, it } from 'vitest';

import { buildSpace } from './helpers';
import { readResource } from '../resources';

/** What `plitzi://issues/{env}` reads of a space: the builder's Space check, whole. */
const issuesOf = (space = buildSpace()) => {
  const read = readResource(space, { environment: 'main' }, 'plitzi://issues/main');
  if (!read) {
    throw new Error('plitzi://issues/main answered nothing');
  }

  return read.data as {
    errors: { code: string; elementId: string | null }[];
    warnings: { code: string }[];
    suggestions: { code: string; fix: string | null }[];
  };
};

describe('plitzi://issues', () => {
  // What a batch's answer never repeats — the space already had it — an agent reads here before it starts.
  it('lists what the space already has: its errors, then its shorter ways once there is none', () => {
    const space = buildSpace();
    space.schema.flat.c1.definition.bindings = { attributes: [{ id: 'b', to: 'content', source: 'list_home.item.x' }] };

    expect(issuesOf(space).errors.map(issue => [issue.code, issue.elementId])).toEqual([
      ['MISMATCHED_BINDING_SOURCE', 'c1']
    ]);
    expect(issuesOf(space).suggestions).toEqual([]);

    Reflect.deleteProperty(space.schema.flat.c1.definition, 'bindings');
    space.style.platform.desktop.unused = {
      name: 'unused',
      type: 'class',
      attributes: { base: { default: { color: 'red' } } },
      cache: ''
    };

    const unused = issuesOf(space).suggestions.find(suggestion => suggestion.code === 'unused-class');
    expect(unused?.fix).toBeTruthy();
  });

  // The way out is the same words for each issue of a code: thirty of one said it thirty times.
  it('says what a code means with its first issue alone', () => {
    const space = buildSpace();
    space.schema.flat.c1.definition.bindings = {
      attributes: ['content', 'title'].map(to => ({ id: to, to, source: 'list_home.item.x' }))
    };

    expect(issuesOf(space).errors.map(issue => [issue.code, 'fix' in issue])).toEqual([
      ['MISMATCHED_BINDING_SOURCE', true],
      ['MISMATCHED_BINDING_SOURCE', false]
    ]);
  });
});
