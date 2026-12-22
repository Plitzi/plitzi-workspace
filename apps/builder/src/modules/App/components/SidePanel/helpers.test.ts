import { describe, expect, it } from 'vitest';

import { getPopups } from '@pmodules/App/helpers/utils';

import { RAIL_FOOT, RAIL_LABELS, RAIL_NAMES, RAIL_SEPARATORS, splitRail } from './helpers';

const { left, right } = getPopups({});
const panels = [...left, ...right].map(({ id, settings: { title } }) => ({
  id,
  title: typeof title === 'string' ? title : ''
}));

describe('what the rail shows', () => {
  it('keeps every panel in sight, the settings at its foot', () => {
    const { panels: shown, foot } = splitRail(left);

    expect(foot.map(({ id }) => id)).toEqual(['settings']);
    expect([...shown, ...foot]).toHaveLength(left.length);
  });

  it('names only panels there are', () => {
    const ids = new Set(panels.map(({ id }) => id));
    const named = [...RAIL_SEPARATORS, ...RAIL_FOOT, ...Object.keys(RAIL_LABELS), ...Object.keys(RAIL_NAMES)];

    expect(named.filter(id => !ids.has(id))).toEqual([]);
  });

  it('writes under each icon one word of what the panel is called', () => {
    panels.forEach(({ id, title }) => {
      const name = RAIL_NAMES[id] ?? title;
      const label = RAIL_LABELS[id] ?? title;

      expect(name, id).toContain(label);
      expect(label, id).not.toContain(' ');
    });
  });
});
