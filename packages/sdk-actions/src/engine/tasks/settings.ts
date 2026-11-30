import { ActionRefusal } from '@plitzi/sdk-shared/functions';
import { isRecord } from '@plitzi/sdk-shared/helpers';

import type { ActionTask, ActionTaskContext } from '../types';
import type { ActionKvStore } from '@plitzi/sdk-shared/functions';

/**
 * A space's own settings: what its people change from its own pages — an address, a number of days, a threshold —
 * rather than from its code or its variables, and what every run of the space reads, whatever started it: a page, a
 * schedule, a hook, a tenant's page. What a seed or a project gives is only where a setting starts (`settings.get`'s
 * `defaults`): once set, the space's own value stands. Kept per environment, in the space's store and apart from what
 * its code keeps (`ctx.spaceKv`). Readable by every run — a tenant's included — so never a secret: those are credentials.
 */

const KEY = /^[a-z][A-Za-z0-9.]{0,63}$/;

/** The most a setting holds: a line or a short paragraph, never a document. */
const MOST = 2000;

/** The most settings one step reads or writes: a page of them, never the store. */
const MOST_AT_ONCE = 50;

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const WHOLE = /^-?\d+$/;

type Rule = { type: 'text' | 'email' | 'whole'; least?: number; most?: number };

const nameOf = (key: string): string => {
  if (!KEY.test(key)) {
    throw new ActionRefusal(
      `"${key}" is not a setting's name: a lowercase letter, then letters, digits or dots — supportEmail, reports.days`
    );
  }

  return key;
};

const storedAs = (key: string): string => `space-setting:${key}`;

const storeOf = (ctx: ActionTaskContext): ActionKvStore => {
  if (!ctx.spaceKv) {
    throw new Error('This server keeps no store for the space: its settings have nowhere to be');
  }

  return ctx.spaceKv;
};

/** A JSON object handed as a param — already one, or its text — refused, naming the param, when it is not. */
const objectParam = (value: unknown, param: string): Record<string, unknown> => {
  if (isRecord(value)) {
    return value;
  }

  if (typeof value === 'string' && value.trim() !== '') {
    try {
      const parsed: unknown = JSON.parse(value);
      if (isRecord(parsed)) {
        return parsed;
      }
    } catch {
      // Said below, with what the param must be.
    }
  }

  throw new ActionRefusal(`\`${param}\` is a JSON object of settings by name — {"supportEmail": "…"}`);
};

/** Each setting's text: a string or a number given, trimmed; anything else refused, naming the setting. */
const textsOf = (value: unknown, param: string): Map<string, string> => {
  const entries = Object.entries(objectParam(value, param));
  if (entries.length === 0) {
    throw new ActionRefusal(`\`${param}\` names no setting`);
  }

  if (entries.length > MOST_AT_ONCE) {
    throw new ActionRefusal(`A step reads or writes ${String(MOST_AT_ONCE)} settings at most`);
  }

  return new Map(
    entries.map(([key, given]) => {
      if (typeof given !== 'string' && typeof given !== 'number') {
        throw new ActionRefusal(`The setting "${key}" is a text or a number`);
      }

      return [nameOf(key.trim()), String(given).trim()];
    })
  );
};

const ruleOf = (key: string, given: unknown): Rule => {
  if (given === undefined) {
    return { type: 'text' };
  }

  const type = isRecord(given) ? given.type : undefined;
  if (!isRecord(given) || (type !== 'text' && type !== 'email' && type !== 'whole')) {
    throw new ActionRefusal(`The rule of "${key}" is {"type": "text" | "email" | "whole", "least"?, "most"?}`);
  }

  const bound = (value: unknown, name: string): number | undefined => {
    if (value === undefined) {
      return undefined;
    }

    if (typeof value !== 'number' || !Number.isInteger(value)) {
      throw new ActionRefusal(`The rule of "${key}": \`${name}\` is a whole number`);
    }

    return value;
  };

  return { type, least: bound(given.least, 'least'), most: bound(given.most, 'most') };
};

/** Why a value does not hold to its rule, said with the fix — or nothing when it does. An empty value always holds. */
const breaks = (key: string, value: string, rule: Rule): string | undefined => {
  if (value === '') {
    return undefined;
  }

  if (value.length > MOST) {
    return `"${key}" holds ${String(MOST)} characters at most`;
  }

  if (rule.type === 'email' && !EMAIL.test(value)) {
    return `"${key}" is an email address — name@example.com — not "${value}"`;
  }

  if (rule.type !== 'whole') {
    return undefined;
  }

  const range =
    rule.least !== undefined && rule.most !== undefined
      ? ` from ${String(rule.least)} to ${String(rule.most)}`
      : rule.least !== undefined
        ? ` of ${String(rule.least)} or more`
        : rule.most !== undefined
          ? ` of ${String(rule.most)} or less`
          : '';
  const number = Number(value);
  const outside =
    !WHOLE.test(value) ||
    (rule.least !== undefined && number < rule.least) ||
    (rule.most !== undefined && number > rule.most);

  return outside ? `"${key}" is a whole number${range}, not "${value}"` : undefined;
};

const get: ActionTask<{ defaults: string }> = {
  namespace: 'settings',
  action: 'get',
  title: 'Read Space Settings',
  description:
    "The space's settings named in `defaults` — each as its people last set it (`settings.set`), or its value there, where the space starts it, until they do. Read by any run of the space. Answers `values` by name, and the names still at their default (`defaulted`).",
  params: {
    defaults: {
      type: 'codemirror-json',
      canBind: true,
      defaultValue: '{}',
      label: 'Each setting and its value until it is set'
    }
  },
  run: async ({ defaults }, ctx) => {
    const kv = storeOf(ctx);
    const values: Record<string, string> = {};
    const defaulted: string[] = [];
    for (const [key, fallback] of textsOf(defaults, 'defaults')) {
      const kept = await kv.get(storedAs(key));
      if (typeof kept === 'string') {
        values[key] = kept;
      } else {
        values[key] = fallback;
        defaulted.push(key);
      }
    }

    return { values, defaulted };
  }
};

const set: ActionTask<{ values: string; defaults: string; rules: string }> = {
  namespace: 'settings',
  action: 'set',
  title: 'Change Space Settings',
  description:
    "Sets the space's settings in `values` — empty, or its value in `defaults` (the same `settings.get` reads), back to where it starts — from the space's own pages: never a tenant's, whose people do not configure the space. Each is held to its rule (`rules`: text, an email, a whole number from `least` to `most`) and none is written unless all hold. Who may is the action's access rule. Never a secret: every run reads them. Answers the names whose value it `changed` and a `message`.",
  params: {
    values: { type: 'codemirror-json', canBind: true, defaultValue: '{}', label: 'Each setting and its new value' },
    defaults: {
      type: 'codemirror-json',
      canBind: true,
      defaultValue: '',
      label: 'Where each starts, as settings.get reads them'
    },
    rules: {
      type: 'codemirror-json',
      canBind: true,
      defaultValue: '{}',
      label: 'What each must be: {"days": {"type": "whole", "least": 1, "most": 90}}'
    }
  },
  run: async ({ values, defaults, rules }, ctx) => {
    if (ctx.tenant) {
      throw new ActionRefusal(
        "settings.set is the space's, from its own pages: a tenant's page does not configure the space"
      );
    }

    const given = textsOf(values, 'values');
    const starts = defaults === '' ? new Map<string, string>() : textsOf(defaults, 'defaults');
    const ruled = rules === '' ? {} : objectParam(rules, 'rules');
    const refused = [...given].flatMap(([key, value]) => breaks(key, value, ruleOf(key, ruled[key])) ?? []);
    if (refused.length > 0) {
      throw new ActionRefusal(`Nothing was saved: ${refused.join('; ')}`);
    }

    const kv = storeOf(ctx);
    const changed: string[] = [];
    for (const [key, value] of given) {
      // What a run reads, before and after: a value saved as its start is the start — not kept, so it moves with it.
      const start = starts.get(key) ?? '';
      const kept = await kv.get(storedAs(key));
      const before = typeof kept === 'string' ? kept : start;
      const after = value === '' ? start : value;
      if (after === start) {
        if (typeof kept === 'string') {
          await kv.delete(storedAs(key));
        }
      } else if (after !== kept) {
        await kv.set(storedAs(key), after);
      }

      if (after !== before) {
        changed.push(key);
      }
    }

    const message =
      changed.length === 0 ? 'Nothing changed: every setting already held that' : `Saved: ${changed.join(', ')}`;
    ctx.log(message);

    return { changed, message };
  }
};

export const settingsTasks = [get, set] as ActionTask<Record<string, unknown>>[];
