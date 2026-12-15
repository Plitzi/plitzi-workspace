import { describe, expect, it } from 'vitest';

import {
  borderFallbackOf,
  defaultWeightOf,
  hexOf,
  lookFieldsOf,
  opacityPercentOf,
  paintChoicesOf,
  paintSwatchOf,
  shadowChoicesOf,
  weightChoicesOf
} from './lookFields';

import type { SketchLayer, SketchLook, SketchObject, SketchObjectKind } from '@plitzi/sdk-shared/sketch';

const base = { id: 'n', parentId: 'home', box: { x: 0, y: 0, width: 100, height: 40, rotation: 0 }, version: 1, z: 1 };
const object = (kind: SketchObjectKind, look: SketchLook = {}): SketchObject => ({
  ...base,
  type: 'object',
  kind,
  look
});
const layer: SketchLayer = { ...base, type: 'layer', look: {}, arrangement: { mode: 'free' } };

describe('the inspector’s look fields', () => {
  it('offers only what changes how each is drawn', () => {
    expect([...lookFieldsOf(object('heading'))].sort()).toEqual([
      'color',
      'font',
      'fontSize',
      'fontWeight',
      'lineHeight',
      'opacity',
      'textAlign'
    ]);
    expect([...lookFieldsOf(layer)].sort()).toEqual(['border', 'fill', 'opacity', 'radius', 'shadow']);
    expect(lookFieldsOf(object('button')).has('fill')).toBe(true);
    expect(lookFieldsOf(object('button')).has('fontWeight')).toBe(true);
    expect([...lookFieldsOf(object('icon'))].sort()).toEqual(['color', 'fontSize', 'opacity']);
  });

  it('names each weight, the default first with what it is — a heading bold — and one set by hand kept', () => {
    expect(defaultWeightOf(object('heading'))).toBe(700);
    expect(weightChoicesOf(object('text'))[0]).toEqual({ value: '', label: 'Default · Regular 400' });
    expect(weightChoicesOf(object('text', { fontWeight: 650 })).at(-1)).toEqual({ value: '650', label: 'Weight 650' });
  });

  it('offers no shadow, the space’s and the presets, and keeps one written by hand', () => {
    const choices = shadowChoicesOf(new Set(['card']), '0 0 2px red');

    expect(choices.map(each => each.label)).toEqual(['None', 'card', 'Soft', 'Medium', 'Strong', 'As written']);
  });

  it('shows a colour as it is — a token’s value, a value picked, nothing for the default — and as a colour input takes it', () => {
    const colors = { primary: '#1e3a8a' };

    expect(paintChoicesOf(colors, '#ff0000').map(each => each.value)).toEqual(['', 'primary', '#ff0000']);
    expect(paintSwatchOf(colors, 'primary')).toBe('#1e3a8a');
    expect(paintSwatchOf(colors, undefined)).toBeUndefined();
    expect(hexOf('#ABC')).toBe('#aabbcc');
    expect(hexOf('rgb(0 0 0)')).toBe('#000000');
  });

  it('draws a border given a width and no colour in the space’s border colour, else its first', () => {
    expect(borderFallbackOf({ primary: '#000', border: '#ddd' })).toBe('border');
    expect(borderFallbackOf({ primary: '#000' })).toBe('primary');
    expect(borderFallbackOf({})).toBe('#d4d4d8');
  });

  it('reads opacity as a percentage, 100 where none is set', () => {
    expect(opacityPercentOf(undefined)).toBe(100);
    expect(opacityPercentOf(0.35)).toBe(35);
  });
});
