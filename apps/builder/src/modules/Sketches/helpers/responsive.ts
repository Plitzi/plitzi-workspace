import { SKETCH_PAGE_GAP, SKETCH_PAGE_SIZES, sketchClearSpot } from '@plitzi/sdk-authoring';
import { pageFootprint } from '@plitzi/sdk-shared/sketch';

import { copiesOf } from './copies';
import { newSketchNodeId } from './ids';
import { reflowed } from './reflow';

import type { Sketch, SketchNode, SketchOperation, SketchPage, SketchPageWidth } from '@plitzi/sdk-shared/sketch';

type Box = { x: number; y: number; width: number; height: number };

const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The narrower widths a page is tried at beside it: a desktop's at a tablet's and a phone's, a tablet's at a phone's. */
export const narrowerThan = (breakpoint: SketchPageWidth): SketchPageWidth[] =>
  breakpoint === 'desktop' ? ['tablet', 'phone'] : breakpoint === 'tablet' ? ['phone'] : [];

/**
 * A page at the narrower widths, beside it — each a copy laid out again for its width (`reflowed`): what stood side
 * by side stacked where it no longer has room, words as tall as they come out — to see the three at once, and each then
 * worked on as any page. Right of the page when that is clear, else where the sketch has room.
 */
export const narrowerVersions = (
  page: SketchPage,
  state: { sketch: Pick<Sketch, 'pageIds' | 'notes' | 'references'>; pages: Readonly<Record<string, SketchPage>> }
): { operations: SketchOperation[]; ids: string[] } => {
  const versions = narrowerThan(page.breakpoint).map(breakpoint => {
    const { width } = SKETCH_PAGE_SIZES[breakpoint];
    const laid = reflowed(page, width);

    return { breakpoint, width, height: laid.height, laid, id: newSketchNodeId('page') };
  });
  if (versions.length === 0) {
    return { operations: [], ids: [] };
  }

  const wide = versions.reduce((sum, each) => sum + each.width, 0) + SKETCH_PAGE_GAP * (versions.length - 1);
  const tall = Math.max(...versions.map(each => each.height));
  const beside = { x: page.x + page.width + SKETCH_PAGE_GAP, y: page.y, width: wide, height: tall };
  const taken: Box[] = [
    ...state.sketch.pageIds.flatMap(id => (Object.hasOwn(state.pages, id) ? [pageFootprint(state.pages[id])] : [])),
    ...state.sketch.notes,
    ...state.sketch.references
  ];
  const at = taken.some(box => overlap(box, beside))
    ? sketchClearSpot(state, { width: wide, height: tall })
    : { x: beside.x, y: beside.y };

  const tried = Object.fromEntries(
    Object.entries(page.tries).flatMap(([token, value]) => (value === undefined ? [] : [[token, value]]))
  );
  let x = at.x;
  const operations = versions.flatMap(({ breakpoint, width, height, laid, id }): SketchOperation[] => {
    const into = { ...page, id, nodes: {} };
    const copies = copiesOf(Object.values(page.nodes), into, false);
    const ids = new Map(Object.values(page.nodes).map((node, index) => [copies.nodes[index].id, node.id]));
    const nodes = copies.nodes.map((copy): SketchNode => {
      const from = ids.get(copy.id) ?? copy.id;
      const box = Object.hasOwn(laid.boxes, from) ? laid.boxes[from] : copy.box;
      const size = Object.hasOwn(laid.sizes, from) ? laid.sizes[from] : undefined;
      const look = size === undefined ? copy.look : { ...copy.look, fontSize: size };

      return copy.type === 'layer' ? { ...copy, box, look, arrangement: { mode: 'free' } } : { ...copy, box, look };
    });
    const left = x;
    x += width + SKETCH_PAGE_GAP;

    return [
      {
        op: 'addPage',
        id,
        title: `${page.title} · ${breakpoint}`,
        breakpoint,
        ...(page.fidelity ? { fidelity: page.fidelity } : {}),
        ...(page.scheme ? { scheme: page.scheme } : {}),
        width,
        height,
        x: left,
        y: at.y,
        source: { kind: 'sketch-page', pageId: page.id }
      },
      ...(Object.keys(tried).length > 0 ? [{ op: 'updatePage' as const, pageId: id, tries: tried }] : []),
      ...(nodes.length > 0 ? [{ op: 'put' as const, pageId: id, nodes }] : [])
    ];
  });

  return { operations, ids: versions.map(each => each.id) };
};
