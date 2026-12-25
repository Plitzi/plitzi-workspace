import { set } from '@plitzi/sdk-shared/helpers';
import { styleTargetProblem } from '@plitzi/sdk-shared/style';

import processSelector from '../../helpers/processSelector';
import getStyleItem from '../helpers/getStyleItem';
import isValidValue, { isStyleAttributes } from '../helpers/isValueValid';
import { writeStyle } from '../helpers/utils';

import type {
  DisplayMode,
  Style,
  StyleAttributes,
  StyleBlock,
  StyleCategory,
  StyleItem,
  StyleObject,
  StyleStates,
  StyleTarget,
  StyleValue,
  StyleVariants,
  TagType
} from '@plitzi/sdk-shared';

const addSelector = (
  platform: Style['platform'],
  displayMode: DisplayMode,
  selector: string,
  type: TagType,
  path: StyleCategory | undefined,
  value:
    StyleItem['attributes'] | StyleValue | Partial<StyleObject> | StyleVariants | StyleStates | StyleBlock | undefined,
  params: StyleTarget
): boolean => {
  if (!(params as typeof params | undefined)) {
    return false;
  }

  const { componentType, styleSelector, styleState, styleVariant, styleAncestor, stylePseudo, styleCondition } = params;
  if (
    getStyleItem(platform, displayMode, selector) ||
    (!componentType && type === 'element') ||
    (componentType && type !== 'element') ||
    (styleSelector && typeof styleSelector !== 'string') ||
    (!styleSelector && (styleState || styleVariant || styleAncestor || stylePseudo || styleCondition)) ||
    styleTargetProblem(params) !== undefined ||
    (path && path.includes('.')) ||
    !isValidValue(path, value, params)
  ) {
    return false;
  }

  const styleItem: StyleItem = {
    name: selector,
    type,
    attributes: styleSelector ? { [styleSelector]: { default: {} }, base: { default: {} } } : { base: { default: {} } },
    // Left out rather than written empty: GraphQL hands the server `null` where the builder has nothing, and the class
    // each kept of one gesture was not the same — its author's undo was refused as somebody else's change.
    ...(componentType ? { componentType } : {}),
    cache: ''
  };

  if (!styleSelector && isStyleAttributes(value as StyleAttributes)) {
    if (!value || !Object.keys(value).length) {
      value = { base: { default: {} } };
    }

    styleItem.attributes = value as StyleAttributes;
    styleItem.cache = processSelector(styleItem);
    set(platform, `${displayMode}.${selector}`, styleItem);

    return true;
  }

  writeStyle('add', styleItem, styleSelector ?? 'base', path, value, params);
  styleItem.cache = processSelector(styleItem);
  set(platform, `${displayMode}.${selector}`, styleItem);

  return true;
};

export default addSelector;
