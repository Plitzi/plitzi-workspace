// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { fingerprintOf, keptTest, sorted } from './keptPlays';
import { unpacked } from './packedText';
import { setThumbnail } from './thumbnails';

import type { PagePicture } from './pagePicture';
import type { E2eTest } from '@plitzi/sdk-shared';

const DAY = 24 * 60 * 60 * 1000;
const test: E2eTest = { id: 'a', title: 'Adds one', page: '/', steps: [{ kind: 'click', element: 'add' }] };
const page = (body: string): PagePicture => ({
  kind: 'page',
  head: '<head></head>',
  body,
  width: 100,
  height: 80,
  scroll: { left: 0, top: 0 },
  centred: false,
  tone: 'act'
});

describe('the plays kept in the browser', () => {
  it('are of the test as it was: renamed it keeps its own, changed it has none', async () => {
    const kept = await keptTest('1/main', test, { pictures: {} }, 0);
    const isKept = (now: E2eTest, at = 0) => sorted([kept], [now], at).current.length === 1;

    expect(isKept({ ...test, title: 'Adds one more', tags: ['basket'] })).toBe(true);
    expect(isKept({ ...test, width: 390 })).toBe(false);
    expect(isKept({ ...test, steps: [...test.steps, { kind: 'expectShown', element: 'basket' }] })).toBe(false);
    expect(isKept({ ...test, id: 'b' })).toBe(false);
    expect(fingerprintOf({ steps: test.steps, page: '/', title: '', id: 'a' })).toBe(fingerprintOf(test));
  });

  it('are gone after a week', async () => {
    const kept = await keptTest('1/main', test, { pictures: {} }, 0);

    expect(sorted([kept], [test], 6 * DAY).gone).toEqual([]);
    expect(sorted([kept], [test], 7 * DAY)).toEqual({ current: [], gone: [kept] });
  });

  it('hold each page packed, its head once, and the image made of it', async () => {
    const [first, second] = [page('<body>One</body>'), page('<body>Two</body>')];
    setThumbnail(first, 'data:image/webp,1');
    const { pictures } = await keptTest('1/main', test, { pictures: { one: first, two: second } }, 0);
    const [one, two] = [pictures.one?.picture, pictures.two?.picture];

    expect(pictures.one?.small).toBe('data:image/webp,1');
    expect(pictures.two).not.toHaveProperty('small');
    if (one?.kind !== 'page' || two?.kind !== 'page') {
      throw new Error('kept as something else');
    }

    expect(one.head).toBeInstanceOf(Blob);
    expect(one.head).toBe(two.head);
    expect(await unpacked(two.body)).toBe('<body>Two</body>');
  });
});
