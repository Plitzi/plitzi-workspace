import { describe, expect, it } from 'vitest';

import { aboutKey, aboutLabelOf, aboutOfKey, decisionByline, designSystemMarkdown } from './helpers';

import type { Element } from '@plitzi/sdk-shared';
import type { UsageIndex, UsageItem } from '@pmodules/Usages/helpers/usageIndex';

const item = (name: string, uses: number, detail = ''): UsageItem => ({
  key: name,
  name,
  detail,
  elements: Array.from({ length: uses }, (_, index) => ({
    elementId: `e${String(index)}`,
    elementType: 'container',
    tree: { kind: 'page' as const, id: 'home', label: 'Home' },
    via: []
  })),
  references: [],
  unused: uses === 0
});

describe('the design system written down', () => {
  it('lists each part with how many elements use it', () => {
    const index: UsageIndex = {
      components: [item('Card', 3)],
      classes: [item('btn', 1), item('old', 0)],
      variables: [item('brand', 2, 'color')],
      dataSources: []
    };

    const markdown = designSystemMarkdown('Café', index);
    expect(markdown).toContain('# Café: the design system');
    expect(markdown).toContain('- **Card** — used by 3 elements');
    expect(markdown).toContain('- `old` — unused');
    expect(markdown).toContain('- `brand` (color) — used by 2 elements');
  });
});

describe('decisions', () => {
  it('keeps what a decision is about as a select does, and back', () => {
    expect(aboutKey({ pageId: 'home' })).toBe('page:home');
    expect(aboutKey({ pageId: 'home', elementId: 'hero' })).toBe('element:hero');
    expect(aboutKey(undefined)).toBe('');
    expect(aboutOfKey('page:home')).toEqual({ pageId: 'home' });
    expect(aboutOfKey('element:hero')).toEqual({ elementId: 'hero' });
    expect(aboutOfKey('')).toEqual({});
  });

  it('names what it is about, and says when the element is gone', () => {
    const flat = {
      home: { attributes: { name: 'Home' }, definition: { label: 'home' } },
      hero: { attributes: {}, definition: { label: 'Hero title' } }
    } as unknown as Record<string, Element>; // only what the names are read from

    expect(aboutLabelOf({ pageId: 'home' }, flat)).toBe('Page Home');
    expect(aboutLabelOf({ elementId: 'hero' }, flat)).toBe('Hero title');
    expect(aboutLabelOf({ elementId: 'gone' }, flat)).toBe('gone (removed)');
    expect(aboutLabelOf({ pageId: null, elementId: null }, flat)).toBeUndefined();
  });

  it('says who wrote it, through which agent, and when it changed', () => {
    const at = Date.UTC(2026, 11, 1);

    expect(decisionByline({ by: { name: 'ana' }, at })).toBe(`@ana · ${new Date(at).toLocaleDateString()}`);
    expect(decisionByline({ by: { name: 'ana' }, client: 'Claude', at, updatedAt: at })).toBe(
      `@ana via Claude · ${new Date(at).toLocaleDateString()} · changed ${new Date(at).toLocaleDateString()}`
    );
  });
});
