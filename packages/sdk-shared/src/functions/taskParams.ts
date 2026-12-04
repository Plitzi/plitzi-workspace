import { isRecord } from '../helpers/isRecord';

import type { FunctionTaskManifest } from '../types/FunctionTypes';

type TaskParam = FunctionTaskManifest['params'][string];

const stringOf = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined);

const optionsOf = (value: unknown): { label: string; value: string }[] | undefined =>
  Array.isArray(value)
    ? value.flatMap(option => {
        const label = isRecord(option) ? stringOf(option.label) : undefined;
        const optionValue = isRecord(option) ? stringOf(option.value) : undefined;

        return label !== undefined && optionValue !== undefined ? [{ label, value: optionValue }] : [];
      })
    : undefined;

/**
 * One param of a task, rebuilt from what was said rather than trusted — by a bundle the platform ran, or by the source
 * the builder reads as it is typed: only the serializable shapes a step editor draws. A computed `type`, `when` or
 * `options` is code, and a bundle's code runs in the sandbox, never in the builder. What it is not says why, in words
 * that follow `param "<name>"`.
 */
export const taskParamOf = (value: unknown): TaskParam | string => {
  if (!isRecord(value)) {
    return 'is not an object';
  }

  const base = {
    ...(typeof value.canBind === 'boolean' ? { canBind: value.canBind } : {}),
    ...(typeof value.label === 'string' ? { label: value.label } : {}),
    ...(typeof value.when === 'boolean' ? { when: value.when } : {}),
    ...(typeof value.required === 'boolean' ? { required: value.required } : {})
  };
  const bound = (key: 'maxLength' | 'min' | 'max') =>
    typeof value[key] === 'number' && Number.isFinite(value[key]) ? { [key]: value[key] } : {};
  const defaultValue = value.defaultValue;
  switch (value.type) {
    case 'text':
    case 'textarea':
      return {
        ...base,
        type: value.type,
        ...(typeof defaultValue === 'string' || typeof defaultValue === 'number' ? { defaultValue } : {}),
        ...bound('maxLength')
      };
    // Drawn as text, and handed to the task as a number (`withDefaults`), as a callback's `number` is in the browser.
    case 'number':
      return {
        ...base,
        type: 'number',
        ...(typeof defaultValue === 'number' ? { defaultValue } : {}),
        ...bound('min'),
        ...bound('max')
      };
    case 'codemirror-text':
    case 'codemirror-json':
      return { ...base, type: value.type, ...(typeof defaultValue === 'string' ? { defaultValue } : {}) };
    case 'boolean':
      return { ...base, type: 'boolean', ...(typeof defaultValue === 'boolean' ? { defaultValue } : {}) };
    case 'list':
      return {
        ...base,
        type: 'list',
        ...(Array.isArray(defaultValue) ? { defaultValue: defaultValue.filter(item => typeof item === 'string') } : {}),
        ...(typeof value.maxItems === 'number' && Number.isInteger(value.maxItems) && value.maxItems > 0
          ? { maxItems: value.maxItems }
          : {})
      };
    case 'elements':
      return {
        ...base,
        type: 'elements',
        ...(Array.isArray(defaultValue) ? { defaultValue: defaultValue.filter(id => typeof id === 'string') } : {}),
        ...(typeof value.elementType === 'string' ? { elementType: value.elementType } : {})
      };
    case 'select': {
      const options = optionsOf(value.options);
      if (!options?.length) {
        return 'is a select with no options';
      }

      return { ...base, type: 'select', options, ...(typeof defaultValue === 'string' ? { defaultValue } : {}) };
    }
    default:
      return `has a type the builder cannot draw ("${String(value.type)}"): text, number, textarea, codemirror-text, codemirror-json, boolean, elements, list or select`;
  }
};
