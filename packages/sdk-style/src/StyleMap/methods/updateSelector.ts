import { set } from '@plitzi/sdk-shared/helpers';
import { DISPLAY_MODES, isDisplayMode, styleTargetProblem } from '@plitzi/sdk-shared/style';

import processSelector from '../../helpers/processSelector';
import getStyleItem from '../helpers/getStyleItem';
import isValidValue from '../helpers/isValueValid';
import { writeStyle } from '../helpers/utils';

import type {
  DisplayMode,
  Style,
  StyleBlock,
  StyleCategory,
  StyleItem,
  StyleObject,
  StyleStates,
  StyleTarget,
  StyleValue,
  StyleVariants
} from '@plitzi/sdk-shared';

/**
 * A selector is one thing at every width, and a width holds it only where it has rules: one written for the desktop and
 * edited at the tablet begins there, instead of the edit being lost or a second class made for it.
 */
const itemAtNewWidth = (platform: Style['platform'], displayMode: string, selector: string): StyleItem | undefined => {
  if (!isDisplayMode(displayMode)) {
    return undefined;
  }

  const written = DISPLAY_MODES.map(mode => getStyleItem(platform, mode, selector)).find(Boolean);

  return written && { ...written, attributes: { base: { default: {} } }, cache: '' };
};

const updateSelector = (
  platform: Style['platform'],
  displayMode: DisplayMode,
  selector: string,
  path: StyleCategory | undefined,
  value:
    StyleItem['attributes'] | StyleValue | Partial<StyleObject> | StyleVariants | StyleStates | StyleBlock | undefined,
  params: StyleTarget & { styleSelector: string }
) => {
  if (!(params as typeof params | undefined)) {
    return false;
  }

  const { componentType, styleSelector } = params;
  const styleItem = getStyleItem(platform, displayMode, selector) ?? itemAtNewWidth(platform, displayMode, selector);

  if (
    !styleItem ||
    !styleSelector ||
    (!componentType && styleItem.type === 'element') ||
    (componentType && styleItem.type !== 'element') ||
    (styleSelector && typeof styleSelector !== 'string') ||
    (path && path.includes('.')) ||
    styleTargetProblem(params) !== undefined ||
    !isValidValue(path, value, params)
  ) {
    return false;
  }

  writeStyle('update', styleItem, styleSelector, path, value, params);
  set(styleItem, 'cache', processSelector(styleItem));
  set(platform, `${displayMode}.${selector}`, styleItem);

  return true;
};

export default updateSelector;
