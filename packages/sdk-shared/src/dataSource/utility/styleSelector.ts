import { get } from '../../helpers/lodash';

import type { DataSourceUtility, DataSourceUtilityParamsValue, DisplayMode, Element, Style } from '../../types';

const callback = (
  source: unknown,
  params: DataSourceUtilityParamsValue,
  _element: Partial<Element>,
  dataSources = {} as Record<string, unknown>
) => {
  const { originalSelector, append } = params;
  // The class it names, or — none named — the one the data says: a binding that picks a class from the state.
  const named = typeof params.selector === 'string' ? params.selector : '';
  const selector = named || (typeof source === 'string' ? source.trim() : '');

  const finalSelector: string[] = [];
  // Not appended, it replaces what the field held: the class alone. It answered nothing, and a binding that switched a
  // class left the element with none.
  if (!append) {
    finalSelector.push(...(selector ? [selector] : []));
  } else if (!originalSelector) {
    // Appended to the selector the field held — or alone when it held none: `sourceTo` is the field's, never the source.
    const held = typeof dataSources.sourceTo === 'string' ? dataSources.sourceTo : '';
    finalSelector.push(...(held ? [held] : []), ...(selector ? [selector] : []));
  } else {
    const originalSelector = get(_element as Element, 'definition.styleSelectors.base', '');
    finalSelector.push(...(originalSelector ? [originalSelector] : []), ...(selector ? [selector] : []));
  }

  if (!finalSelector.length) {
    return '';
  }

  if (finalSelector.length === 1) {
    return finalSelector[0];
  }

  return finalSelector.join(' ');
};

const styleSelector: DataSourceUtility = {
  action: 'styleSelector',
  title: 'Style Selector',
  type: 'utility',
  params: {
    originalSelector: {
      label: 'Original Selector',
      description: 'This will append the original selector (require append option enabled)',
      defaultValue: false,
      disabled: ({ append }) => !append,
      type: 'checkbox'
    },
    append: {
      label: 'Append Selector',
      defaultValue: false,
      type: 'checkbox'
    },
    selector: {
      label: 'Selector',
      defaultValue: '',
      type: 'select',
      options: (
        _params: DataSourceUtilityParamsValue,
        _element?: Partial<Element>,
        data?: { stylePlatform?: Style['platform'] }
      ) => {
        const stylePlatform = data?.stylePlatform;
        if (!stylePlatform) {
          return [];
        }

        return (Object.keys(stylePlatform) as DisplayMode[]).map(displayMode => ({
          label: displayMode,
          options: Object.values(stylePlatform[displayMode])
            .filter(item => item.type === 'class')
            .map(item => ({ label: item.name, value: item.name }))
        }));
      }
    }
  },
  preview: { append: '', originalSelector: '', selector: '' },
  callback
};

export default styleSelector;
