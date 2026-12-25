import { describe, expect, it } from 'vitest';

import { picturesOf, withPicture } from './pictures';

import type { PagePicture } from './pagePicture';
import type { E2eStep } from '@plitzi/sdk-shared';

const image = (src: string): PagePicture => ({ kind: 'image', src });
const click: E2eStep = { kind: 'click', element: 'add' };
const shown: E2eStep = { kind: 'expectShown', element: 'basket' };

describe('the pictures of a test', () => {
  it('follow their steps as they are moved, and leave one that changed', () => {
    const steps = [click, click, shown];
    const kept = steps.reduce((all, _, at) => withPicture(all, { id: 'a', steps }, at, image(String(at))), {});

    expect(picturesOf(kept, { id: 'a', steps })).toEqual([image('0'), image('1'), image('2')]);
    expect(picturesOf(kept, { id: 'a', steps: [shown, { ...click, element: 'other' }, click] })).toEqual([
      image('2'),
      undefined,
      image('0')
    ]);
    expect(picturesOf(kept, { id: 'b', steps })).toEqual([undefined, undefined, undefined]);
  });

  it('let go of the tests seen longest ago once they weigh too much', () => {
    const heavy = image('x'.repeat(25_000_000));
    const all = ['a', 'b', 'c'].reduce((kept, id) => withPicture(kept, { id, steps: [click] }, 0, heavy), {});

    expect(Object.keys(all)).toEqual(['b', 'c']);
  });
});
