import type {
  SketchLookPatch,
  SketchNode,
  SketchObjectFields,
  SketchOperation,
  SketchPage
} from '@plitzi/sdk-shared/sketch';

const numberOf = (value: string): number | undefined => {
  const parsed = Number(value);

  return value.trim() !== '' && Number.isFinite(parsed) ? parsed : undefined;
};

/** The look's fields, as the inspector names them. */
const LOOK_FIELDS: Readonly<Record<string, true>> = {
  fill: true,
  color: true,
  font: true,
  fontSize: true,
  fontWeight: true,
  lineHeight: true,
  radius: true,
  shadow: true,
  opacity: true
};

/** A look field set — or taken away, its words emptied — as the look's own types take it. */
const lookPatchOf = (name: string, value: string): SketchLookPatch | undefined => {
  const words = value.trim();
  const number = numberOf(value);
  const cleared = words === '';
  switch (name) {
    case 'fill':
    case 'color':
    case 'font':
    case 'shadow':
      return { [name]: cleared ? null : words };
    case 'fontSize':
    case 'fontWeight':
    case 'lineHeight':
    case 'radius':
    case 'opacity':
      return cleared ? { [name]: null } : number === undefined ? undefined : { [name]: number };
    default:
      return undefined;
  }
};

const BOX_FIELDS = new Set(['x', 'y', 'width', 'height', 'rotation']);

const TEXT_FIELDS = new Set(['text', 'placeholder', 'alt', 'src', 'name']);

/** What typing `value` into a layer's or an object's field writes: none when it is not a value that field takes. */
export const nodeFieldOperation = (
  page: SketchPage,
  node: SketchNode,
  name: string,
  value: string
): SketchOperation | undefined => {
  const at = { op: 'update' as const, pageId: page.id, id: node.id };
  if (BOX_FIELDS.has(name)) {
    const parsed = numberOf(value);
    if (parsed === undefined || ((name === 'width' || name === 'height') && parsed < 1)) {
      return undefined;
    }

    return { ...at, box: { [name]: Math.round(parsed) } };
  }

  if (Object.hasOwn(LOOK_FIELDS, name)) {
    const look = lookPatchOf(name, value);

    return look ? { ...at, look } : undefined;
  }

  if (TEXT_FIELDS.has(name)) {
    const fields: SketchObjectFields = { [name]: value === '' && name !== 'text' ? null : value };

    return { ...at, fields };
  }

  if (name === 'classes') {
    const classes = value.split(/\s+/).filter(Boolean);

    return { ...at, fields: { classes: classes.length > 0 ? classes : null } };
  }

  return undefined;
};

/** What typing `value` into a page's field writes. */
export const pageFieldOperation = (page: SketchPage, name: string, value: string): SketchOperation | undefined => {
  if (name === 'title') {
    return value.trim() === '' ? undefined : { op: 'updatePage', pageId: page.id, title: value };
  }

  if (name === 'note') {
    return { op: 'updatePage', pageId: page.id, note: value === '' ? null : value };
  }

  const parsed = numberOf(value);

  return (name === 'width' || name === 'height') && parsed !== undefined && parsed >= 1
    ? { op: 'updatePage', pageId: page.id, [name]: Math.round(parsed) }
    : undefined;
};
