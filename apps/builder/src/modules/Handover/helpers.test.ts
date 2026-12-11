import { describe, expect, it } from 'vitest';

import { designSystemMarkdown } from './helpers';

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
