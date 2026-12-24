import { describe, expect, it } from 'vitest';

import { patchJson } from './patchJson';

const file = {
  posts: [
    { slug: 'a', title: 'A' },
    { slug: 'b', title: 'B' }
  ],
  total: 2
};

describe('patchJson', () => {
  it('changes one field of the item its own fields name, and leaves the rest', () => {
    expect(patchJson(file, { at: ['posts', { slug: 'b' }, 'title'], set: 'New' })).toEqual({
      ok: true,
      value: {
        posts: [
          { slug: 'a', title: 'A' },
          { slug: 'b', title: 'New' }
        ],
        total: 2
      }
    });
    expect(file.posts[1].title).toBe('B');
  });

  it('adds a field, an item, and takes one out', () => {
    expect(patchJson(file, { at: ['posts', 0, 'draft'], set: null })).toMatchObject({
      value: { posts: [{ slug: 'a', title: 'A', draft: null }, { slug: 'b' }] }
    });
    expect(patchJson([1], { at: [], append: 2 })).toEqual({ ok: true, value: [1, 2] });
    expect(patchJson(file, { at: ['posts', 0], remove: true })).toMatchObject({ value: { posts: [{ slug: 'b' }] } });
    expect(patchJson(file, { at: ['total'], remove: true })).toEqual({ ok: true, value: { posts: file.posts } });
  });

  it('writes a field named as the prototype is as a field', () => {
    const made = patchJson({}, { at: ['__proto__'], set: { x: 1 } });

    expect(made.ok && JSON.stringify(made.value)).toBe('{"__proto__":{"x":1}}');
  });

  it.each([
    [{ at: ['posts', 5], set: 1 }, 'has 2 items'],
    [{ at: ['posts', 'title'], set: 1 }, 'is a list'],
    [{ at: ['posts', { slug: 'z' }, 'title'], set: 1 }, 'has no item with {"slug":"z"}'],
    [{ at: ['posts', {}], remove: true as const }, 'has no item'],
    [{ at: ['menu', 'title'], set: 1 }, 'has no field "menu"'],
    [{ at: ['gone'], remove: true as const }, 'has no field "gone"'],
    [{ at: ['total', 'x'], set: 1 }, 'holds nothing'],
    [{ at: ['total'], append: 1 }, 'not a list'],
    [{ at: [0], set: 1 }, 'is an object'],
    [{ at: [], remove: true as const }, 'deleteDataFile'],
    [{ at: ['total'] }, 'it has none'],
    [{ at: ['total'], set: 1, append: 2 }, 'set and append']
  ])('refuses %j, saying why', (change, problem) => {
    expect(patchJson(file, change)).toMatchObject({ ok: false, problem: expect.stringContaining(problem) as string });
  });

  it('refuses a description two items answer to', () => {
    expect(patchJson([{ a: 1 }, { a: 1 }], { at: [{ a: 1 }], set: 0 })).toMatchObject({
      problem: expect.stringContaining('2 items') as string
    });
  });
});
