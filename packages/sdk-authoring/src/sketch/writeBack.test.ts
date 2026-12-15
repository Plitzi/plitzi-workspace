import { describe, expect, it } from 'vitest';

import { sketchNodesFromSpace } from './fromSpace';
import { object, page } from './tests/fixtures';
import { sketchSpaceChangedSince, sketchTakenOf, sketchWriteBack } from './writeBack';

import type { Element } from '@plitzi/sdk-shared';
import type { SketchNode, SketchObject } from '@plitzi/sdk-shared/sketch';

const element = (
  id: string,
  type: string,
  attributes: Record<string, unknown> = {},
  items?: string[],
  parentId?: string
): Element => ({
  id,
  attributes,
  definition: {
    type,
    label: '',
    rootId: 'about',
    ...(parentId ? { parentId } : {}),
    ...(items ? { items } : {}),
    styleSelectors: { base: '' }
  }
});

const flat: Record<string, Element> = {
  about: element('about', 'page', { name: 'About' }, ['hero', 'footer']),
  hero: element('hero', 'container', {}, ['title', 'lead'], 'about'),
  title: element('title', 'heading', { content: 'About us' }, undefined, 'hero'),
  lead: element('lead', 'text', { content: 'Who we are' }, undefined, 'hero'),
  footer: element('footer', 'text', { content: '© 2026' }, undefined, 'about')
};

const measured = {
  about: { box: { x: 0, y: 0, width: 1440, height: 900 } },
  hero: { box: { x: 0, y: 0, width: 1440, height: 400 } },
  title: { box: { x: 100, y: 100, width: 600, height: 60 } },
  lead: { box: { x: 100, y: 200, width: 600, height: 40 } },
  footer: { box: { x: 100, y: 800, width: 600, height: 40 } }
};

const taken = () => {
  const drawn = sketchNodesFromSpace({ flat, rootId: 'about', pageId: 'home', measured });

  return { nodes: drawn.nodes, taken: sketchTakenOf(flat, Object.keys(flat), drawn.nodes, 1) };
};

const byId = (nodes: SketchNode[]): Record<string, SketchNode> =>
  Object.fromEntries(nodes.map(node => [node.id, node]));

const convert = { spaceClasses: {}, spaceVariables: {}, linkTargets: {} };

describe('a sketch page taken from the space, written back', () => {
  it('writes nothing when nothing changed', () => {
    const { nodes, taken: was } = taken();

    expect(sketchWriteBack({ page: page(nodes), flat, rootId: 'about', taken: was, convert })).toEqual({
      attributes: [],
      bound: [],
      looks: [],
      orders: [],
      added: [],
      removed: []
    });
  });

  it('keeps the words drawn above a field as its label, and never adds them again as an element', () => {
    const form: Record<string, Element> = {
      about: element('about', 'page', { name: 'About' }, ['email']),
      email: element('email', 'formControl', { label: 'Email', placeholder: '' }, undefined, 'about')
    };
    const nodes: SketchNode[] = [
      object('email-label', { text: 'Email', box: { x: 100, y: 100, width: 120, height: 20, rotation: 0 } }),
      object('email', {
        kind: 'input',
        text: '',
        placeholder: '',
        box: { x: 100, y: 128, width: 320, height: 40, rotation: 0 }
      })
    ];
    const was = sketchTakenOf(form, ['about', 'email'], nodes, 1);

    const plan = sketchWriteBack({ page: page(nodes), flat: form, rootId: 'about', taken: was, convert });

    expect(plan.added).toEqual([]);
    expect(plan.attributes).toEqual([]);
  });

  it('draws words bound to a component’s props as they rendered, and never writes over the binding', () => {
    const card: Record<string, Element> = {
      card: element('card', 'container', {}, ['name']),
      name: element('name', 'heading', { content: '{{ props.name }}' }, undefined, 'card')
    };
    const drawn = sketchNodesFromSpace({
      flat: card,
      rootId: 'card',
      pageId: 'home',
      measured: {
        card: { box: { x: 0, y: 0, width: 400, height: 200 } },
        name: { box: { x: 0, y: 0, width: 400, height: 40 }, text: ' Ana López ' }
      }
    });
    const name = byId(drawn.nodes).name as SketchObject; // A heading is drawn as an object.

    expect(name.text).toBe('Ana López');

    const edited = { ...name, text: 'Someone else' };
    const plan = sketchWriteBack({
      page: page([edited]),
      flat: card,
      rootId: 'card',
      taken: sketchTakenOf(card, ['card', 'name'], drawn.nodes, 1),
      convert
    });

    expect(plan.attributes).toEqual([]);
    expect(plan.bound).toEqual(['name']);
  });

  it('writes the words changed, a look changed to the element’s own, what was removed and the order now', () => {
    const { nodes, taken: was } = taken();
    const changed = byId(nodes);
    const title = changed.title as SketchObject; // The heading taken is an object: the test drew it.
    changed.title = { ...title, text: 'Who we are, really', look: { color: '#ff0000' } };
    changed.lead = { ...changed.lead, z: 0 };
    delete changed.footer;

    const plan = sketchWriteBack({ page: page(Object.values(changed)), flat, rootId: 'about', taken: was, convert });

    expect(plan.attributes).toEqual([{ elementId: 'title', set: { content: 'Who we are, really' } }]);
    expect(plan.looks).toEqual([{ elementId: 'title', css: { color: '#ff0000' } }]);
    expect(plan.removed).toEqual(['footer']);
    expect(plan.orders).toEqual([{ elementId: 'hero', items: ['lead', 'title'] }]);
  });

  it('converts what is new on the sketch into its container, before the element it now precedes', () => {
    const { nodes, taken: was } = taken();
    const added: SketchNode = {
      id: 'cta',
      parentId: 'hero',
      type: 'object',
      kind: 'button',
      text: 'Join us',
      box: { x: 100, y: 150, width: 160, height: 44, rotation: 0 },
      z: 1,
      version: 1,
      look: {}
    };
    const lead = byId(nodes).lead;

    const plan = sketchWriteBack({
      page: page([...nodes.filter(node => node.id !== 'lead'), { ...lead, z: 2 }, added]),
      flat,
      rootId: 'about',
      taken: was,
      convert
    });

    expect(plan.added.map(each => [each.parentId, each.spec.type, each.spec.attributes?.content])).toEqual([
      ['hero', 'button', 'Join us']
    ]);
  });

  it('says what changed in the space since it was taken', () => {
    const { taken: was } = taken();

    expect(
      sketchSpaceChangedSince({ ...flat, lead: { ...flat.lead, attributes: { content: 'Changed meanwhile' } } }, was)
    ).toEqual(['lead']);
  });
});
