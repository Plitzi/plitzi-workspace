import type { SketchBox, SketchLook, SketchObject, SketchObjectKind, SketchPage, Sketch } from '../model';

/** A new name, as the document and the page's markup take one: a letter first, then letters, digits and `-`. */
export const newId = (prefix: string): string => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

/** How far apart pages are laid on the sketch, side by side. */
export const PAGE_GAP = 160;

/**
 * What a placeholder is filled with: a grey seen through, which reads on a light space and a dark one alike — the
 * words over it are in the space's own colours.
 */
export const PLACEHOLDER_FILL = 'rgba(127, 127, 127, 0.16)';

/** A desktop page's size when one is made: what the RFC's first phases draw. */
export const DESKTOP = { width: 1440, height: 1200 } as const;

/** The smallest a page is made, either way: a phone's width is 360. */
export const MIN_PAGE = 320;

/** Where each kind of object starts, and what it says, when it is added. */
const STARTS: Readonly<Record<SketchObjectKind, Pick<SketchObject, 'width' | 'height' | 'text' | 'look'>>> = {
  heading: { width: 560, height: 72, text: 'A heading that says what this is', look: { fontSize: 48 } },
  text: {
    width: 480,
    height: 72,
    text: 'A sentence or two of what the visitor gets, in their words.',
    look: { fontSize: 18 }
  },
  button: { width: 180, height: 48, text: 'Get started', look: {} },
  image: { width: 480, height: 320, text: '', look: { fill: PLACEHOLDER_FILL } },
  shape: { width: 320, height: 200, text: '', look: { fill: PLACEHOLDER_FILL, radius: 16 } }
};

export type SketchAction =
  | { type: 'replace'; sketch: Sketch }
  | { type: 'addPage'; page: SketchPage }
  | { type: 'movePage'; pageId: string; x: number; y: number }
  | { type: 'addObjects'; pageId: string; objects: SketchObject[] }
  | { type: 'place'; pageId: string; boxes: Record<string, Partial<SketchBox>> }
  | { type: 'updatePage'; pageId: string; title?: string; width?: number; height?: number }
  | { type: 'removePage'; pageId: string }
  | { type: 'update'; pageId: string; objectId: string; text?: string; classes?: string; look?: SketchLook }
  | { type: 'remove'; pageId: string; objectIds: string[] }
  | { type: 'duplicate'; pageId: string; objectIds: string[]; ids: Record<string, string> }
  | { type: 'reorder'; pageId: string; objectIds: string[]; to: 'front' | 'back' };

const onPage = (sketch: Sketch, pageId: string, change: (page: SketchPage) => SketchPage): Sketch => ({
  ...sketch,
  pages: sketch.pages.map(page => (page.id === pageId ? change(page) : page))
});

const topOf = (page: SketchPage): number => Math.max(0, ...page.objects.map(object => object.z));
const bottomOf = (page: SketchPage): number => Math.min(0, ...page.objects.map(object => object.z));

/** What each change does to a sketch: a new sketch, the old one untouched (undo keeps it). */
export const sketchReducer = (sketch: Sketch, action: SketchAction): Sketch => {
  switch (action.type) {
    case 'replace':
      return action.sketch;
    case 'addPage':
      return { ...sketch, pages: [...sketch.pages, action.page] };
    case 'movePage':
      return {
        ...sketch,
        pages: sketch.pages.map(page => (page.id === action.pageId ? { ...page, x: action.x, y: action.y } : page))
      };
    case 'addObjects':
      return onPage(sketch, action.pageId, page => {
        const top = topOf(page);

        return {
          ...page,
          objects: [...page.objects, ...action.objects.map((object, index) => ({ ...object, z: top + index + 1 }))]
        };
      });
    case 'place':
      return onPage(sketch, action.pageId, page => ({
        ...page,
        objects: page.objects.map(object =>
          Object.hasOwn(action.boxes, object.id) ? { ...object, ...action.boxes[object.id] } : object
        )
      }));
    case 'updatePage':
      return onPage(sketch, action.pageId, page => ({
        ...page,
        ...(action.title === undefined ? {} : { title: action.title }),
        ...(action.width === undefined ? {} : { width: Math.max(MIN_PAGE, action.width) }),
        ...(action.height === undefined ? {} : { height: Math.max(MIN_PAGE, action.height) })
      }));
    case 'removePage':
      return { ...sketch, pages: sketch.pages.filter(page => page.id !== action.pageId) };
    case 'update':
      return onPage(sketch, action.pageId, page => ({
        ...page,
        objects: page.objects.map(object =>
          object.id === action.objectId
            ? {
                ...object,
                ...(action.text === undefined ? {} : { text: action.text }),
                ...(action.classes === undefined ? {} : { classes: action.classes }),
                ...(action.look === undefined ? {} : { look: { ...object.look, ...action.look } })
              }
            : object
        )
      }));
    case 'remove':
      return onPage(sketch, action.pageId, page => ({
        ...page,
        objects: page.objects.filter(object => !action.objectIds.includes(object.id))
      }));
    case 'duplicate':
      return onPage(sketch, action.pageId, page => {
        let z = topOf(page);
        const copies = page.objects
          .filter(object => action.objectIds.includes(object.id) && Object.hasOwn(action.ids, object.id))
          .map(object => ({ ...object, id: action.ids[object.id], x: object.x + 24, y: object.y + 24, z: (z += 1) }));

        return { ...page, objects: [...page.objects, ...copies] };
      });
    case 'reorder':
      return onPage(sketch, action.pageId, page => {
        let z = action.to === 'front' ? topOf(page) : bottomOf(page);

        return {
          ...page,
          objects: page.objects.map(object =>
            action.objectIds.includes(object.id)
              ? { ...object, z: action.to === 'front' ? (z += 1) : (z -= 1) }
              : object
          )
        };
      });
  }
};

/** A new object of a kind, centred on the page's visible middle (`at`), its words a placeholder to write over. */
export const newObject = (kind: SketchObjectKind, at: { x: number; y: number }): SketchObject => {
  const start = STARTS[kind];

  return {
    id: newId(kind),
    kind,
    x: Math.round(at.x - start.width / 2),
    y: Math.round(at.y - start.height / 2),
    width: start.width,
    height: start.height,
    rotation: 0,
    z: 0,
    text: start.text,
    classes: '',
    look: { ...start.look }
  };
};

/** A new empty page, laid right of the sketch's last one. */
export const newPage = (sketch: Sketch, title: string): SketchPage => {
  const last = sketch.pages.at(-1);

  return {
    id: newId('page'),
    title,
    x: last ? last.x + last.width + PAGE_GAP : 0,
    y: last ? last.y : 0,
    width: DESKTOP.width,
    height: DESKTOP.height,
    objects: []
  };
};

/** A copy of a page, with its own names, laid right of the sketch's last one: another take on it. */
export const copyOfPage = (sketch: Sketch, page: SketchPage): SketchPage => {
  const placed = newPage(sketch, `${page.title} (copy)`);

  return {
    ...placed,
    width: page.width,
    height: page.height,
    objects: page.objects.map(object => ({ ...object, id: newId(object.kind) }))
  };
};
