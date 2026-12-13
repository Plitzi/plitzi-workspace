import type { SketchAction } from './sketchState';
import type { SketchObject, SketchPage } from '../model';

const numberOf = (value: string): number | undefined => {
  const parsed = Number(value);

  return value.trim() !== '' && Number.isFinite(parsed) ? parsed : undefined;
};

/** What typing `value` into an object's field changes: none when it is not a value that field takes. */
export const objectFieldAction = (
  page: SketchPage,
  object: SketchObject,
  name: string,
  value: string
): SketchAction | undefined => {
  const at = { pageId: page.id, objectId: object.id };
  switch (name) {
    case 'text':
    case 'classes':
      return { type: 'update', ...at, [name]: value };
    case 'fill':
    case 'color':
      return { type: 'update', ...at, look: { [name]: value.trim() === '' ? undefined : value } };
    case 'fontSize':
    case 'radius': {
      const parsed = numberOf(value);

      return value.trim() === '' || (parsed !== undefined && parsed >= 0)
        ? { type: 'update', ...at, look: { [name]: parsed } }
        : undefined;
    }
    case 'x':
    case 'y':
    case 'width':
    case 'height':
    case 'rotation': {
      const parsed = numberOf(value);
      if (parsed === undefined || ((name === 'width' || name === 'height') && parsed < 1)) {
        return undefined;
      }

      return { type: 'place', pageId: page.id, boxes: { [object.id]: { [name]: Math.round(parsed) } } };
    }
    default:
      return undefined;
  }
};

/** What typing `value` into a page's field changes. */
export const pageFieldAction = (page: SketchPage, name: string, value: string): SketchAction | undefined => {
  if (name === 'title') {
    return { type: 'updatePage', pageId: page.id, title: value };
  }

  const parsed = numberOf(value);
  if ((name === 'width' || name === 'height') && parsed !== undefined) {
    return { type: 'updatePage', pageId: page.id, [name]: Math.round(parsed) };
  }

  return undefined;
};
