import { describe, expect, it } from 'vitest';

import { sketchReplayStepsOf } from './agentReplay';

import type { SketchNode, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const node = (id: string, parentId: string, z: number, version = 1): SketchNode =>
  ({
    id,
    parentId,
    type: parentId === 'home' && id.startsWith('band') ? 'layer' : 'object',
    kind: 'button',
    box: { x: 0, y: 0, width: 100, height: 40, rotation: 0 },
    z,
    version,
    look: {}
  }) as SketchNode;

const page = (nodes: SketchNode[], id = 'home'): SketchPage => ({
  id,
  sketchId: 's1',
  title: id,
  x: 0,
  y: 0,
  width: 1000,
  height: 800,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: Object.fromEntries(nodes.map(each => [each.id, each])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1
});

describe('an agent’s write played on the sketch', () => {
  it('brings what it added or changed in the order the page draws it, a layer before what it holds', () => {
    const before = page([node('kept', 'home', 1), node('title', 'home', 2)]);
    const after = page([
      node('kept', 'home', 1),
      node('title', 'home', 2, 2),
      node('band', 'home', 3),
      node('cta', 'band', 1)
    ]);
    const steps = sketchReplayStepsOf([{ before, after }], ['home']);

    expect(steps.map(step => step.focus.nodeId)).toEqual(['title', 'band', 'cta']);
    // The first moment: the changed title as it now is; the band and what it holds yet to come.
    expect(Object.keys(steps[0].pages.home.nodes)).toEqual(['kept', 'title']);
    expect(steps[0].pages.home.nodes.title.version).toBe(2);
    expect(Object.keys(steps[1].pages.home.nodes)).toEqual(['kept', 'title', 'band']);
    expect(Object.keys(steps[2].pages.home.nodes)).toHaveLength(4);
  });

  it('plays a page it made from empty, and pages in the sketch’s order', () => {
    const made = page([node('hero', 'made', 1)], 'made');
    const home = { before: page([]), after: page([node('one', 'home', 1)]) };
    const steps = sketchReplayStepsOf([{ before: undefined, after: made }, home], ['home', 'made']);

    expect(steps.map(step => step.focus)).toEqual([
      { pageId: 'home', nodeId: 'one' },
      { pageId: 'made', nodeId: 'hero' }
    ]);
    expect(Object.keys(steps[0].pages.made.nodes)).toEqual([]);
  });

  it('has nothing to play when the write added or changed nothing', () => {
    const same = page([node('kept', 'home', 1)]);

    expect(sketchReplayStepsOf([{ before: same, after: same }], ['home'])).toEqual([]);
  });
});
