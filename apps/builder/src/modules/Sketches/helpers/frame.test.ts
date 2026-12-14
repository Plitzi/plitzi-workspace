import { describe, expect, it } from 'vitest';

import { dragGhost } from './frame';

describe('what a drag draws', () => {
  it('paints its copies as a page drawn the other way would, and as their own again', () => {
    const frame = document.implementation.createHTMLDocument('frame');
    frame.body.innerHTML = '<button data-plitzi-el="cta" style="color: rgb(255, 0, 0)"><span>Go</span></button>';
    const host = document.createElement('div');
    document.body.append(host);

    const ghost = dragGhost(frame, host, ['cta']);
    ghost.move({ cta: { x: 10, y: 20, width: 100, height: 40, rotation: 0 } });
    const copy = host.querySelector('button');

    ghost.restyle({ cta: ['color:#27272a', 'border:1px solid #a1a1aa'] });

    expect(copy?.style.getPropertyValue('color')).toBe('rgb(39, 39, 42)');
    expect(copy?.style.getPropertyPriority('color')).toBe('important');
    expect(copy?.style.getPropertyValue('left')).toBe('10px');

    ghost.restyle(undefined);

    expect(copy?.style.getPropertyPriority('color')).toBe('');
    expect(copy?.style.getPropertyValue('top')).toBe('20px');

    ghost.remove();
    host.remove();
  });
});
