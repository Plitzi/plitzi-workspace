import { baseDefaultValue, isStyleCategory, styleConstants } from '@plitzi/sdk-shared/style';

import type { InheritData } from '../../../../../helpers/calculateInheriting';
import type { StyleCategory, StyleObject, StyleValue } from '@plitzi/sdk-shared';
import type { KeyframeRules } from '@plitzi/sdk-shared/style';

/** What a frame is edited with first: what an animation moves off the main thread, then its colours. */
export const FRAME_MAIN_KEYS: StyleCategory[] = [
  'opacity',
  'transform',
  'filter',
  'box-shadow',
  'background-color',
  'color'
];

/** Every property of the vocabulary, by name: what a frame may hold beyond its main ones. */
export const FRAME_PROPERTIES: StyleCategory[] = [...new Set(Object.values(styleConstants))].sort();

/** A frame's rules as the inspector reads a class's: its properties of the vocabulary. */
export const frameStyle = (rules: KeyframeRules): StyleObject =>
  Object.fromEntries(Object.entries(rules).filter(([key]) => isStyleCategory(key)));

/** A frame with one property set — or taken away, set to nothing. */
export const withRule = (rules: KeyframeRules, key: string, value: StyleValue | undefined): KeyframeRules => {
  const { [key]: _was, ...rest } = rules;

  return value === undefined || value === '' ? rest : { ...rest, [key]: value };
};

/** The properties a frame holds beyond its main ones, in the order they are written. */
export const otherRules = (rules: KeyframeRules): [string, StyleValue][] =>
  Object.entries(rules).filter(([key]) => !isStyleCategory(key) || !FRAME_MAIN_KEYS.includes(key));

/** A frame inherits nothing: it is no element's, and no class is around it. */
export const NO_INHERIT: InheritData = { tree: [], style: {}, parentStyle: {} };

/** What a property is given as it is added to a frame: what CSS starts it at. */
export const startingValue = (key: string): StyleValue =>
  isStyleCategory(key) && Object.hasOwn(baseDefaultValue, key) ? baseDefaultValue[key] : 'initial';
