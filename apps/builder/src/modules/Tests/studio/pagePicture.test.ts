// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { cropOf, takePicture } from './pagePicture';
import { canvasDocument } from './tests/canvasDocument';

describe('the page as it was at a step', () => {
  it('holds what its fields held, a secret as dots', () => {
    const page = canvasDocument('<input id="a" /><input id="b" type="password" /><input id="c" type="checkbox" />');
    const field = (id: string) => page.querySelector<HTMLInputElement>(`#${id}`);
    Object.assign(field('a') ?? {}, { value: 'Ana' });
    Object.assign(field('b') ?? {}, { value: 'hidden' });
    Object.assign(field('c') ?? {}, { checked: true });
    const picture = takePicture(page, undefined, 'act');
    const body = picture?.kind === 'page' ? picture.body : '';

    expect(body).toContain('value="Ana"');
    expect(body).toContain('value="••••••"');
    expect(body).not.toContain('hidden');
    expect(body).toContain('checked=""');
  });

  it('holds nothing that runs, and leaves the page as it was', () => {
    const page = canvasDocument('<p>Hi</p><script>1</script><iframe></iframe>');
    const picture = takePicture(page, undefined, 'act');

    expect(picture?.kind === 'page' && picture.body).toBe('<body><p>Hi</p></body></html>');
    expect(page.querySelector('iframe')).not.toBeNull();
  });

  it('says where the element the step is about was', () => {
    const picture = (target?: string) => takePicture(canvasDocument('<p data-plitzi-el="a">Hi</p>'), target, 'check');

    expect(picture('a')).toMatchObject({ tone: 'check', spot: { left: 0, top: 0 } });
    expect(picture('gone')).not.toHaveProperty('spot');
    expect(picture()).not.toHaveProperty('spot');
  });
});

describe('what a small picture shows', () => {
  const box = { width: 128, height: 80 };
  const page = { width: 1440, height: 900 };

  it('is the middle of the top of the page when the step is about no element', () => {
    expect(cropOf(page, box)).toEqual({ scale: 128 / 640, left: 400, top: 0 });
  });

  it('is the element with room around it, never past the page', () => {
    const middle = cropOf({ ...page, spot: { left: 700, top: 430, width: 40, height: 40 } }, box);
    expect(middle.left + 420 / 2).toBe(720);
    expect(middle.scale).toBe(128 / 420);

    const corner = cropOf({ ...page, spot: { left: 1400, top: 0, width: 40, height: 40 } }, box);
    expect([corner.left, corner.top]).toEqual([1440 - 420, 0]);
  });

  it('starts where an element too wide to be read whole does', () => {
    const spot = { left: 200, top: 300, width: 1000, height: 40 };
    const wide = cropOf({ ...page, spot }, box);

    expect([wide.left, wide.scale]).toEqual([200 - 32, 128 / 640]);
    // A button's name is in its middle.
    expect(cropOf({ ...page, spot, centred: true }, box).left).toBe(700 - 320);
  });
});
