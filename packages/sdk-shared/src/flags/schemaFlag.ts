import { isRecord } from '../helpers/isRecord';
import { slugOf } from '../helpers/slug';

import type { SchemaFlag, SchemaFlagRollout } from '../types';

const FLAG_NAME = '[A-Za-z_][A-Za-z0-9_]*';

/** A flag name: what `{{ flags.<name> }}` reads, so it has to be a valid key in a template path. */
export const FLAG_NAME_PATTERN = new RegExp(`^${FLAG_NAME}$`);

/** A gate as authoring and MCP write it: `name` while the flag is on, `!name` while it is off. */
export const FLAG_GATE_PATTERN = new RegExp(`^!?${FLAG_NAME}$`);

// Names a path resolver walks into instead of reading: a flag called `__proto__` would be a way into the prototype.
const RESERVED_FLAG_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

export const isFlagName = (name: string): boolean => FLAG_NAME_PATTERN.test(name) && !RESERVED_FLAG_NAMES.has(name);

/** The name a person's words make: `Rebajas de enero` is `rebajasDeEnero` — empty when they hold none a flag can have. */
export const flagNameFrom = (words: string): string => {
  const typed = words.trim();
  if (isFlagName(typed)) {
    return typed;
  }

  const name = slugOf(typed)
    .replace(/^[0-9-]+/, '')
    .replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());

  return isFlagName(name) ? name : '';
};

/** A rollout as the resolver reads one: a whole share from 0 to 100, and the answer it gives. */
export const isFlagRollout = (value: unknown): value is SchemaFlagRollout =>
  isRecord(value) &&
  typeof value.percent === 'number' &&
  Number.isInteger(value.percent) &&
  value.percent >= 0 &&
  value.percent <= 100 &&
  typeof value.value === 'boolean';

/**
 * Whether a value is a flag as the resolver reads it — what every writer checks before storing one: a mutation, the
 * live channel, the linter. A rule's `when` has to be a group; whether it says anything is the linter's to warn about.
 */
export const isSchemaFlag = (value: unknown): value is SchemaFlag =>
  isRecord(value) &&
  typeof value.value === 'boolean' &&
  (value.description === undefined || typeof value.description === 'string') &&
  Array.isArray(value.rules) &&
  value.rules.every((rule: unknown) => isRecord(rule) && typeof rule.value === 'boolean' && isRecord(rule.when)) &&
  (value.rollout === undefined || isFlagRollout(value.rollout));
