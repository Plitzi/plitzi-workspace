import { describe, expect, it } from 'vitest';

import { historyReducer } from './history';
import { stressObjects } from './sample';
import { copyOfPage, newObject, newPage, sketchReducer } from './sketchState';
import { parseSketch } from './storedSketch';

import type { HistoryAction, SketchHistory } from './history';
import type { Sketch } from '../model';

const sketch = (): Sketch => {
  const empty: Sketch = { id: 'sketch-1', title: 'Sketch', pages: [] };
  const page = { ...newPage(empty, 'Home'), id: 'home' };

  return {
    ...empty,
    pages: [{ ...page, objects: [{ ...newObject('heading', { x: 100, y: 100 }), id: 'title', z: 1 }] }]
  };
};

describe('changing a sketch', () => {
  it('puts what is added on top, and moves several at once', () => {
    const added = sketchReducer(sketch(), {
      type: 'addObjects',
      pageId: 'home',
      objects: [{ ...newObject('button', { x: 0, y: 0 }), id: 'cta' }]
    });
    const placed = sketchReducer(added, { type: 'place', pageId: 'home', boxes: { title: { x: 5 }, cta: { y: 7 } } });
    const [title, cta] = placed.pages[0].objects;

    expect(cta.z).toBeGreaterThan(title.z);
    expect([title.x, cta.y]).toEqual([5, 7]);
  });

  it('lays a new page and a copy right of the last, the copy with names of its own', () => {
    const start = sketch();
    const copy = copyOfPage(start, start.pages[0]);

    expect(copy.x).toBe(start.pages[0].x + start.pages[0].width + 160);
    expect(copy.objects[0].id).not.toBe('title');
    expect(copy.objects[0].text).toBe(start.pages[0].objects[0].text);
  });

  it('keeps a page at least a phone wide', () => {
    const narrowed = sketchReducer(sketch(), { type: 'updatePage', pageId: 'home', width: 10 });

    expect(narrowed.pages[0].width).toBe(320);
  });

  it('fills a page to measure without leaving it', () => {
    const page = sketch().pages[0];
    const objects = stressObjects(page, 200);

    expect(objects).toHaveLength(200);
    expect(
      objects.every(object => object.x + object.width <= page.width && object.y + object.height <= page.height)
    ).toBe(true);
  });
});

describe('undo', () => {
  const start = (): SketchHistory => ({ past: [], present: sketch(), future: [] });
  const rename = (title: string): HistoryAction => ({
    type: 'change',
    action: { type: 'updatePage', pageId: 'home', title },
    mergeKey: 'home:title'
  });

  it('takes the keystrokes of one field back as one step, and a field left again as another', () => {
    let history = start();
    for (const title of ['H', 'Ho', 'Hom']) {
      history = historyReducer(history, rename(title));
    }

    history = historyReducer(history, { type: 'seal' });
    history = historyReducer(history, rename('Home 2'));

    expect(history.past).toHaveLength(2);
    expect(historyReducer(history, { type: 'undo' }).present.pages[0].title).toBe('Hom');
  });

  it('redoes what was undone, until something new is changed', () => {
    const changed = historyReducer(start(), rename('About'));
    const undone = historyReducer(changed, { type: 'undo' });

    expect(historyReducer(undone, { type: 'redo' }).present.pages[0].title).toBe('About');
    expect(historyReducer(undone, rename('Pricing')).future).toEqual([]);
  });
});

describe('a sketch read back from the browser', () => {
  it('is read whole as it was written', () => {
    const written = sketch();

    expect(parseSketch(JSON.parse(JSON.stringify(written)))).toEqual(written);
  });

  it('is set aside whole when any part of it is not a sketch’s', () => {
    const written = sketch();
    const [page] = written.pages;
    const broken = {
      ...written,
      pages: [{ ...page, objects: page.objects.map(object => ({ ...object, kind: 'video' })) }]
    };

    expect(parseSketch(broken)).toBeUndefined();
    expect(parseSketch('a sketch')).toBeUndefined();
  });
});
