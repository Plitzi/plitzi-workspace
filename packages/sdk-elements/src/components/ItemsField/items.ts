/** One entry of a list's data: a record of fields, or a plain value (`['Mon', 'Tue']`). */
export type ItemRecord = Record<string, unknown>;

export type ItemFieldKind = 'text' | 'long' | 'number' | 'switch' | 'other';

export type ItemField = { name: string; label: string; kind: ItemFieldKind };

/** The words past which a field is written over several lines. */
const LONG_TEXT = 60;

/** The fields that name a record to a person, in the order they are looked for. */
const TITLE_FIELDS = ['title', 'name', 'label', 'heading', 'question', 'text'];

export const isRecord = (value: unknown): value is ItemRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** `firstName`, `first-name` → `First name`. */
export const fieldLabel = (name: string): string => {
  const words = name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .trim()
    .toLowerCase();

  return words.charAt(0).toUpperCase() + words.slice(1);
};

const kindOf = (values: unknown[]): ItemFieldKind => {
  const said = values.filter(value => value !== undefined && value !== null);
  if (said.every(value => typeof value === 'string')) {
    return said.some(value => value.length > LONG_TEXT || value.includes('\n')) ? 'long' : 'text';
  }

  if (said.every(value => typeof value === 'number')) {
    return 'number';
  }

  return said.every(value => typeof value === 'boolean') ? 'switch' : 'other';
};

/** The fields of the list's records — every one any of them has, so a record without one can be given it. */
export const itemFields = (items: readonly unknown[]): ItemField[] => {
  const records = items.filter(isRecord);
  const names = [...new Set(records.flatMap(record => Object.keys(record)))];

  return names.map(name => ({ name, label: fieldLabel(name), kind: kindOf(records.map(record => record[name])) }));
};

const shownText = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value).trim() : '';

/** What a record is called in the panel: the field that names it, else the first with words, else its place. */
export const itemTitle = (item: unknown, index: number): string => {
  if (!isRecord(item)) {
    return shownText(item) || `Item ${index + 1}`;
  }

  const named = TITLE_FIELDS.map(name => shownText(item[name])).find(text => text !== '');
  const first = Object.entries(item).find(
    ([name, value]) => name !== 'id' && typeof value === 'string' && value !== ''
  );

  return named ?? (shownText(first?.[1]) || `Item ${index + 1}`);
};

/** `value` if no item is named by it yet, else the next free `value-2`, `value-3`…: two rows never share a name. */
const freeName = (value: string, taken: ReadonlySet<unknown>): string => {
  for (let count = 2; ; count++) {
    const name = `${value.replace(/-\d+$/, '')}-${count}`;
    if (!taken.has(name)) {
      return name;
    }
  }
};

/** What names a row (`itemKey`, else `id`), made its own in a copy; a number, the next one up. */
const withOwnName = (record: ItemRecord, items: readonly unknown[], itemKey: string): ItemRecord => {
  const taken = items.filter(isRecord).map(item => item[itemKey]);
  const name = record[itemKey];
  if (typeof name === 'number') {
    const numbers = taken.filter(value => typeof value === 'number');

    return { ...record, [itemKey]: Math.max(...numbers, 0) + 1 };
  }

  return typeof name === 'string' && name !== '' ? { ...record, [itemKey]: freeName(name, new Set(taken)) } : record;
};

export const copyOf = (item: unknown, items: readonly unknown[], itemKey: string): unknown => {
  const copy: unknown = structuredClone(item);

  return isRecord(copy) ? withOwnName(copy, items, itemKey || 'id') : copy;
};

const EMPTY: Record<ItemFieldKind, unknown> = { text: '', long: '', number: 0, switch: false, other: undefined };

/** A new item, with the fields of the others and nothing in them — only what no form writes is copied from the last. */
export const newItem = (items: readonly unknown[], itemKey: string): unknown => {
  const last = items.at(-1);
  if (last === undefined) {
    return { title: '' };
  }

  if (!isRecord(last)) {
    return '';
  }

  const named = itemKey || 'id';
  const copy = copyOf(last, items, itemKey) as ItemRecord; // a record's copy is a record
  const blank = itemFields(items).map(({ name, kind }) => [
    name,
    kind === 'other' || name === named ? copy[name] : EMPTY[kind]
  ]);

  return Object.fromEntries(blank);
};

export const withItem = (items: readonly unknown[], index: number, item: unknown): unknown[] =>
  items.map((current, at) => (at === index ? item : current));

export const movedItem = (items: readonly unknown[], from: number, to: number): unknown[] => {
  const rest = items.filter((_item, at) => at !== from);

  return [...rest.slice(0, to), items[from], ...rest.slice(to)];
};
