import { describe, expect, it, vi } from 'vitest';

import { pastePositions, processPaste } from './BuilderHelper';

import type { ComponentDefinition, Element, Schema, Style } from '@plitzi/sdk-shared';

const element = (id: string, type: string, parentId?: string, items?: string[]): Element => ({
  id,
  attributes: {},
  definition: {
    rootId: 'home',
    label: type,
    type,
    styleSelectors: { base: '' },
    ...(parentId ? { parentId } : {}),
    ...(items ? { items } : {})
  }
});

// A paste reads of a type what it is made of — whether it holds children among it; the rest of a definition is not
// what is tested.
const definitions = Object.fromEntries(
  [
    ['page', []],
    ['container', []],
    ['heading', undefined],
    ['paragraph', undefined]
  ].map(([type, items]) => [
    type,
    { attributes: {}, definition: { type, label: type, styleSelectors: { base: '' }, ...(items ? { items } : {}) } }
  ])
) as unknown as Record<string, ComponentDefinition>;

const flat: Record<string, Element> = {
  home: element('home', 'page', undefined, ['hero']),
  hero: element('hero', 'container', 'home', ['hero-title']),
  // Stored with a list of its own, as the ones made from a template are: its type still holds nothing.
  'hero-title': element('hero-title', 'heading', 'hero', [])
};

const style: Style = {
  platform: { desktop: {}, tablet: {}, mobile: {} },
  variables: {},
  theme: { default: 'system', schemes: ['light', 'dark'] },
  fonts: [],
  cache: ''
};

const clipboard = (types: Record<string, string>) =>
  ({
    types: Object.keys(types),
    getData: (type: string) => types[type] ?? ''
    // jsdom has no DataTransfer: what a paste reads of one is these two.
  }) as unknown as DataTransfer;

const copied = (item: Element) =>
  clipboard({
    'application/json': JSON.stringify({
      type: 'add##plitzi-snippet',
      payload: { elements: { acum: { [item.id]: item }, item }, style, variables: [] }
    })
  });

const paste = async (
  data: DataTransfer,
  elementSelected: string,
  taken: (position: string) => boolean = () => true
) => {
  const builderDropElement = vi.fn((_type: string, _data: unknown, position: string) => taken(position));
  const setSelected = vi.fn();
  const done = await processPaste(data, {
    mutate: vi.fn(),
    builderHandler: vi.fn(),
    builderDropElement,
    setSelected,
    getSchema: () => ({ flat, components: {} }) as unknown as Schema,
    getStyle: () => style,
    elementSelected,
    componentDefinitions: definitions,
    baseElementId: 'home'
  });

  return { done, drops: builderDropElement.mock.calls, setSelected };
};

describe('where a paste goes', () => {
  it('is inside what holds others first, and after it when it will not have it', () => {
    expect(pastePositions(flat.hero, definitions)).toEqual(['inside', 'bottom']);
  });

  it('is after what holds nothing, whatever list it was stored with', () => {
    expect(pastePositions(flat['hero-title'], definitions)).toEqual(['bottom']);
  });

  it('is never beside the page, nor anywhere with nothing selected', () => {
    expect(pastePositions(flat.home, definitions)).toEqual(['inside']);
    expect(pastePositions(undefined, definitions)).toEqual([]);
  });
});

describe('processPaste', () => {
  // The copy went inside the heading — `hero-title-2` under `hero-title` — where nothing shows it, and the space's
  // check then refused every publish: "Children in leaf".
  it('puts a heading’s copy right after it, and selects it by the name it was given', async () => {
    const { done, drops, setSelected } = await paste(copied(flat['hero-title']), 'hero-title');

    expect(done).toBe(true);
    expect(drops).toHaveLength(1);
    expect(drops[0]).toEqual([
      'add##plitzi-snippet',
      expect.objectContaining({ baseElement: expect.objectContaining({ id: 'hero-title-2' }) as unknown }),
      'bottom',
      'hero-title',
      'home'
    ]);
    expect(setSelected).toHaveBeenCalledWith('hero-title-2', undefined, true);
  });

  it('holds text to the same rule: a line after a heading, several in a container of theirs', async () => {
    const line = await paste(clipboard({ 'text/plain': 'Hello' }), 'hero-title');
    expect(line.drops[0][2]).toBe('bottom');

    const lines = await paste(clipboard({ 'text/plain': 'One\nTwo' }), 'hero');
    const { baseElement, elements } = lines.drops[0][1] as { baseElement: Element; elements: Record<string, Element> };
    expect(lines.drops[0][2]).toBe('inside');
    expect(baseElement.definition.items).toEqual(Object.keys(elements));
    expect(Object.values(elements).map(each => each.definition.parentId)).toEqual([baseElement.id, baseElement.id]);
  });

  it('tries after an element that will not have it inside, and says when neither takes it', async () => {
    const beside = await paste(copied(flat['hero-title']), 'hero', position => position === 'bottom');
    expect(beside.drops.map(drop => drop[2])).toEqual(['inside', 'bottom']);
    expect(beside.done).toBe(true);

    const nowhere = await paste(copied(flat['hero-title']), 'hero', () => false);
    expect(nowhere.done).toBe(false);
    expect(nowhere.setSelected).not.toHaveBeenCalled();
  });
});
