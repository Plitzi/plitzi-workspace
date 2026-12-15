import { describe, expect, it } from 'vitest';

import { addObject, group, nudge, pasteOnto, styledLike, ungroup } from './commands';
import { commandOf } from './keys';

import type { SketchNode, SketchObject, SketchPage } from '@plitzi/sdk-shared/sketch';

const author = { userId: 1, name: 'ana' };

const object = (id: string, parentId = 'home', locked = false): SketchObject => ({
  id,
  parentId,
  type: 'object',
  kind: 'text',
  text: id,
  box: { x: 10, y: 20, width: 100, height: 40, rotation: 0 },
  z: 1,
  version: 1,
  look: {},
  ...(locked ? { locked: true } : {})
});

const page = (nodes: SketchNode[]): SketchPage => ({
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
  updatedAt: 1
});

describe('the editor’s commands', () => {
  it('adds an object of a kind centred where it is asked, kept on the page, named here', () => {
    const { operations, id } = addObject(page([]), 'button', { x: 10, y: 10 });

    expect(id).toMatch(/^button-/);
    expect(operations[0]).toMatchObject({
      op: 'add',
      node: { id, box: { x: 0, y: 0, width: 180 }, text: 'Get started' }
    });
  });

  it('groups what one parent holds, and not a selection across parents', () => {
    expect(group(page([object('a'), object('b')]), ['a', 'b']).operations[0]).toMatchObject({
      node: { type: 'layer', members: ['a', 'b'] }
    });
    expect(group(page([object('a'), object('b', 'other')]), ['a', 'b']).operations).toEqual([]);
  });

  it('ungroups a layer into what held it', () => {
    const layer: SketchNode = {
      id: 'hero',
      parentId: 'home',
      type: 'layer',
      arrangement: { mode: 'free' },
      box: { x: 0, y: 0, width: 400, height: 300, rotation: 0 },
      z: 1,
      version: 1,
      look: {}
    };

    expect(ungroup(page([layer, object('a', 'hero')]), 'hero')).toEqual([
      { op: 'reparent', pageId: 'home', id: 'a', parentId: 'home' },
      { op: 'delete', pageId: 'home', ids: ['hero'] }
    ]);
  });

  it('nudges what is not locked', () => {
    expect(nudge(page([object('a'), object('b', 'home', true)]), ['a', 'b'], 10, 0)).toEqual([
      { op: 'update', pageId: 'home', id: 'a', box: { x: 20, y: 20 } }
    ]);
  });

  it('pastes copies with names of their own, offset on the same page', () => {
    const { operations, ids } = pasteOnto(page([object('a')]), [object('a')], true);

    expect(ids[0]).not.toBe('a');
    expect(operations[0]).toMatchObject({ op: 'put', nodes: [{ box: { x: 34, y: 44 }, version: 1 }] });
  });

  it('puts a copied look on what is selected whole — what it had and the look has not let go of', () => {
    const styled = { ...object('a'), look: { color: 'muted', fontSize: 14, opacity: 0.5 } };
    const operations = styledLike(page([styled, object('b', 'home', true)]), ['a', 'b'], {
      color: 'primary',
      fontSize: 20,
      fontWeight: 700
    });

    // The locked one is left as it is.
    expect(operations).toEqual([
      {
        op: 'update',
        pageId: 'home',
        id: 'a',
        look: { opacity: null, color: 'primary', fontSize: 20, fontWeight: 700 }
      }
    ]);
  });

  it('reads ⌥⌘C and ⌥⌘V off the key itself, whatever letter ⌥ makes of it', () => {
    const keys = { metaKey: true, ctrlKey: false, shiftKey: false, altKey: true };

    expect(commandOf({ ...keys, key: 'ç', code: 'KeyC' })).toEqual({ type: 'copy-style' });
    expect(commandOf({ ...keys, key: '√', code: 'KeyV' })).toEqual({ type: 'paste-style' });
    expect(commandOf({ ...keys, altKey: false, key: 'c', code: 'KeyC' })).toEqual({ type: 'copy' });
  });
});
