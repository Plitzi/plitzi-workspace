import { describe, expect, it } from 'vitest';

import { FULL_VIEW_IDS, getPopups } from '@pmodules/App/helpers/utils';

import { RAIL_GROUPS, RAIL_LABELS, RAIL_NAMES, splitRail } from './helpers';

const { left, right } = getPopups({});
const panels = [...left, ...right].map(({ id, component, settings: { title } }) => ({
  id,
  wholeView: !component,
  title: typeof title === 'string' ? title : ''
}));

describe('what the rail shows', () => {
  const idsOf = (groups: { id: string }[][]) => groups.map(group => group.map(({ id }) => id));

  it('keeps what opens beside the page above, and what takes its place at the foot, the settings last', () => {
    const { panels: shown, foot } = splitRail(panels.slice(0, left.length));

    expect(idsOf(shown)).toEqual([
      ['elements', 'layerManager', 'pages'],
      ['assets', 'variables', 'advanceStyle'],
      ['stateManager', 'usages']
    ]);
    expect(idsOf(foot)).toEqual([
      ['map', 'sketches', 'tests'],
      ['server', 'handover', 'settings']
    ]);
    expect(idsOf(foot).flat()).toEqual([...FULL_VIEW_IDS]);
  });

  it('puts every panel there is in one group', () => {
    expect(RAIL_GROUPS.flat().sort()).toEqual(panels.map(({ id }) => id).sort());
  });

  it('draws no line for a group a role sees nothing of', () => {
    const viewer = getPopups({ may: () => false }).left.map(({ id, component }) => ({ id, wholeView: !component }));

    expect(idsOf(splitRail(viewer).panels)).toEqual([['layerManager', 'pages'], ['usages']]);
    expect(idsOf(splitRail(viewer).foot)).toEqual([['map']]);
  });

  it('names only panels there are', () => {
    const ids = new Set(panels.map(({ id }) => id));
    const named = [...Object.keys(RAIL_LABELS), ...Object.keys(RAIL_NAMES)];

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
