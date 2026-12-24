import { isRecord } from '@plitzi/sdk-shared/helpers';

/** A step into a JSON value: a field, a position in a list, or the item of a list whose fields say so. */
export type JsonStep = string | number | Readonly<Record<string, string | number | boolean>>;

export type JsonChange = { at: readonly JsonStep[]; set?: unknown; append?: unknown; remove?: true };

export type JsonPatch = { ok: true; value: unknown } | { ok: false; problem: string; available?: string[] };

const LISTED = 20;

const said = (at: readonly JsonStep[]): string => (at.length === 0 ? 'the file' : JSON.stringify(at));

const wrong = (problem: string, available?: string[]): JsonPatch => ({
  ok: false,
  problem,
  ...(available ? { available: available.slice(0, LISTED) } : {})
});

/** Where in a list a step leads: its position, or the one item the step's fields describe. */
const positionIn = (list: readonly unknown[], step: JsonStep, where: string): number | string => {
  if (typeof step === 'number') {
    return Number.isInteger(step) && step >= 0 && step < list.length
      ? step
      : `${where} has ${String(list.length)} items, counted from 0: there is no ${String(step)}`;
  }

  if (typeof step === 'string') {
    return `${where} is a list: name an item by its position (0) or by a field of it ({ "id": 7 }), not "${step}"`;
  }

  const fields = Object.entries(step);
  const found = list.flatMap((item, index) =>
    fields.length > 0 && isRecord(item) && fields.every(([key, value]) => item[key] === value) ? [index] : []
  );

  return found.length === 1
    ? found[0]
    : `${where} has ${found.length === 0 ? 'no item' : `${String(found.length)} items`} with ${JSON.stringify(step)}${found.length === 0 ? '' : ': name one alone'}`;
};

/** The value with what is at one step replaced by what `change` makes of it — copied on the way, never written on. */
const patchAt = (
  value: unknown,
  at: readonly JsonStep[],
  depth: number,
  change: (current: unknown, exists: boolean) => JsonPatch | 'remove'
): JsonPatch => {
  const where = said(at.slice(0, depth));
  if (depth === at.length) {
    const made = change(value, true);

    return made === 'remove' ? wrong('The whole file is removed with deleteDataFile') : made;
  }

  const step = at[depth];
  const last = depth === at.length - 1;
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    const position = positionIn(items, step, where);
    if (typeof position === 'string') {
      return wrong(position);
    }

    const made = last ? change(items[position], true) : patchAt(items[position], at, depth + 1, change);
    if (made === 'remove') {
      return { ok: true, value: items.filter((_, index) => index !== position) };
    }

    return made.ok ? { ok: true, value: items.map((item, index) => (index === position ? made.value : item)) } : made;
  }

  if (!isRecord(value)) {
    return wrong(`${where} is ${JSON.stringify(value)}, which holds nothing: there is no ${said(at)}`);
  }

  if (typeof step !== 'string') {
    return wrong(`${where} is an object: name a field of it, not ${JSON.stringify(step)}`, Object.keys(value));
  }

  const exists = Object.hasOwn(value, step);
  if (!exists && !last) {
    return wrong(`${where} has no field "${step}"`, Object.keys(value));
  }

  const made = last ? change(value[step], exists) : patchAt(value[step], at, depth + 1, change);
  if (made === 'remove') {
    return exists
      ? { ok: true, value: Object.fromEntries(Object.entries(value).filter(([key]) => key !== step)) }
      : wrong(`${where} has no field "${step}"`, Object.keys(value));
  }

  return made.ok ? { ok: true, value: { ...value, [step]: made.value } } : made;
};

/** One change made to a JSON value, or why it cannot be. */
export const patchJson = (value: unknown, change: JsonChange): JsonPatch => {
  const asked = (['set', 'append', 'remove'] as const).filter(key => change[key] !== undefined);
  if (asked.length !== 1) {
    return wrong(
      `A change at ${said(change.at)} takes one of set, append and remove: it has ${asked.join(' and ') || 'none'}`
    );
  }

  return patchAt(value, change.at, 0, (current, exists) => {
    if (change.remove) {
      return 'remove';
    }

    if (change.append === undefined) {
      return { ok: true, value: change.set };
    }

    return Array.isArray(current)
      ? { ok: true, value: [...(current as unknown[]), change.append] }
      : wrong(`${said(change.at)} is ${exists ? 'not a list' : 'not there'}: append adds an item to a list`);
  });
};
