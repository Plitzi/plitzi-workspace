import { describe, expect, it } from 'vitest';

import { listUsages } from './listing';

import type { UsageFilter } from './listing';
import type { UsageItem } from './usageIndex';
import type { DisplayMode } from '@plitzi/sdk-shared';

const element = (id: string) => ({
  elementId: id,
  elementType: 'container',
  label: id,
  tree: { kind: 'page' as const, id: 'home', label: 'Home' },
  via: []
});

const item = (name: string, uses: number, displayModes: DisplayMode[] = ['desktop'], unused = false): UsageItem => ({
  key: `class:${name}`,
  name,
  detail: displayModes.join(', '),
  displayModes,
  elements: Array.from({ length: uses }, (_, index) => element(`${name}-${String(index)}`)),
  references: [],
  unused
});

const classes = [
  item('btn', 3, ['desktop', 'mobile']),
  item('card', 8, ['desktop']),
  item('hero', 1, ['desktop', 'tablet', 'mobile']),
  item('old', 0, ['desktop'], true)
];

const all: UsageFilter = { query: '', unusedOnly: false, sort: 'name', width: 'all' };
const names = (items: UsageItem[]) => items.map(each => each.name);

describe('a list of usages', () => {
  it('keeps the space’s order by name, and orders by how much each is used either way', () => {
    expect(names(listUsages(classes, all))).toEqual(['btn', 'card', 'hero', 'old']);
    expect(names(listUsages(classes, { ...all, sort: 'mostUsed' }))).toEqual(['card', 'btn', 'hero', 'old']);
    expect(names(listUsages(classes, { ...all, sort: 'leastUsed' }))).toEqual(['old', 'hero', 'btn', 'card']);
  });

  // A class with no rule for a phone is drawn there with its desktop rules: the filter finds the ones that have one.
  it('shows the classes with rules at the width asked', () => {
    expect(names(listUsages(classes, { ...all, width: 'mobile' }))).toEqual(['btn', 'hero']);
    expect(names(listUsages(classes, { ...all, width: 'tablet' }))).toEqual(['hero']);
  });

  it('searches, and keeps to what nothing uses when asked, with every filter at once', () => {
    expect(names(listUsages(classes, { ...all, query: 'CA' }))).toEqual(['card']);
    expect(names(listUsages(classes, { ...all, unusedOnly: true }))).toEqual(['old']);
    expect(names(listUsages(classes, { ...all, width: 'mobile', sort: 'mostUsed' }))).toEqual(['btn', 'hero']);
  });
});
