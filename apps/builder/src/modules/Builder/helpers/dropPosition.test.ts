import { describe, expect, it } from 'vitest';

import { dropPositionAt, flowOf } from './dropPosition';

const rect = { x: 0, y: 0, width: 100, height: 40 };

describe('dropPositionAt', () => {
  it('goes along the parent’s direction, whatever side the pointer is on', () => {
    expect(dropPositionAt({ x: 98, y: 30 }, rect, 'column', false)).toBe('bottom');
    expect(dropPositionAt({ x: 98, y: 10 }, rect, 'column', false)).toBe('top');
    expect(dropPositionAt({ x: 98, y: 10 }, rect, 'row', false)).toBe('right');
  });

  it('goes inside what holds others, but for its edges', () => {
    expect(dropPositionAt({ x: 98, y: 20 }, rect, 'column', true)).toBe('inside');
    expect(dropPositionAt({ x: 98, y: 20 }, rect, 'row', true)).toBe('right');
    expect(dropPositionAt({ x: 50, y: 1 }, rect, 'column', true)).toBe('top');
  });
});

describe('flowOf', () => {
  const child = (style: string) => {
    document.body.innerHTML = `<div style="${style}"><p></p></div>`;

    return document.querySelector('p') ?? document.body;
  };

  it('is how the parent lays out its children', () => {
    expect(flowOf(child('display: flex'))).toBe('row');
    expect(flowOf(child('display: flex; flex-direction: column'))).toBe('column');
    expect(flowOf(child('display: block'))).toBe('column');
  });
});
