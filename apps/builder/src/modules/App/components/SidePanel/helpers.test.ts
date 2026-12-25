import { describe, expect, it } from 'vitest';

import { PANEL_IDS, PANELS } from '@pmodules/App/panels';

import { splitRail } from './helpers';

const entries = PANEL_IDS.map(id => ({ id }));
const idsOf = (groups: { id: string }[][]) => groups.map(group => group.map(({ id }) => id));

describe('what the rail shows', () => {
  it('keeps what opens beside the page above, and what takes its place at the foot, the settings last', () => {
    const { panels, foot } = splitRail(entries.filter(({ id }) => PANELS[id].side === 'left'));

    expect(idsOf(panels)).toEqual([
      ['elements', 'layerManager', 'pages'],
      ['assets', 'variables', 'advanceStyle'],
      ['stateManager', 'usages']
    ]);
    expect(idsOf(foot)).toEqual([
      ['map', 'sketches', 'tests'],
      ['server', 'handover', 'settings']
    ]);
  });

  it('keeps the element’s tools apart from the team’s, on the right', () => {
    const { panels, foot } = splitRail(entries.filter(({ id }) => PANELS[id].side === 'right'));

    expect(idsOf(panels)).toEqual([['element-tools'], ['comments', 'reviews', 'branches', 'activity']]);
    expect(foot).toEqual([]);
  });

  it('draws no line for a group a role sees nothing of', () => {
    const { panels, foot } = splitRail(
      entries.filter(({ id }) => PANELS[id].side === 'left' && PANELS[id].needs === undefined)
    );

    expect(idsOf(panels)).toEqual([['layerManager', 'pages'], ['usages']]);
    expect(idsOf(foot)).toEqual([['map']]);
  });

  it('writes under each icon one word of what the panel is called', () => {
    PANEL_IDS.forEach(id => {
      const { title, name = title, word = title } = PANELS[id];

      expect(name, id).toContain(word);
      expect(word, id).not.toContain(' ');
    });
  });
});
