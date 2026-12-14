import type { SketchWriteContext } from '../operations';
import type { SketchSpace } from '../space';
import type { Sketch, SketchLayer, SketchNode, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

export const author = { userId: 1, name: 'Ana' };

export const space: SketchSpace = {
  colors: { primary: '#1e3a8a', surface: '#ffffff', ink: '#111111' },
  shadows: new Set(['soft']),
  spacing: { md: 24 },
  fonts: new Set(['Inter', 'display']),
  classes: new Set(['hero-title']),
  components: { PlanCard: { label: 'Plan card', props: ['plan', 'price'] } }
};

export const object = (id: string, overrides: Partial<SketchObject> = {}): SketchObject => ({
  id,
  parentId: 'home',
  type: 'object',
  kind: 'text',
  text: 'Short words',
  box: { x: 100, y: 100, width: 400, height: 60, rotation: 0 },
  z: 1,
  version: 1,
  look: {},
  ...overrides
});

export const layer = (id: string, overrides: Partial<SketchLayer> = {}): SketchLayer => ({
  id,
  parentId: 'home',
  type: 'layer',
  arrangement: { mode: 'free' },
  box: { x: 0, y: 0, width: 1440, height: 600, rotation: 0 },
  z: 1,
  version: 1,
  look: {},
  ...overrides
});

export const page = (nodes: SketchNode[] = [], overrides: Partial<SketchPage> = {}): SketchPage => ({
  id: 'home',
  sketchId: 's1',
  title: 'Home',
  x: 0,
  y: 0,
  width: 1440,
  height: 900,
  breakpoint: 'desktop',
  source: { kind: 'empty' },
  tries: {},
  nodes: Object.fromEntries(nodes.map(node => [node.id, node])),
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1,
  ...overrides
});

export const sketch = (pageIds: string[] = ['home'], overrides: Partial<Sketch> = {}): Sketch => ({
  id: 's1',
  title: 'Ideas',
  pageIds,
  notes: [],
  references: [],
  flows: [],
  createdBy: author,
  createdAt: 1,
  updatedBy: author,
  updatedAt: 1,
  ...overrides
});

export const context = (overrides: Partial<SketchWriteContext> = {}): SketchWriteContext => {
  let next = 0;

  return {
    space,
    pictures: new Set(['pic1']),
    author,
    writer: 'agent',
    now: 10,
    newId: prefix => `${prefix}${String((next += 1))}`,
    ...overrides
  };
};
