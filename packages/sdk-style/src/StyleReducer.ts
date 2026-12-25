import { produce } from 'immer';

import { set } from '@plitzi/sdk-shared/helpers';
import { replaceEqualDeep } from '@plitzi/sdk-shared/helpers/replaceEqualDeep';
import { mergeSnippetStyle } from '@plitzi/sdk-shared/style';

import { stepStyle } from './helpers/stepStyle';
import { generateCache } from './StyleHelper';
import StyleMap from './StyleMap';

import type { SelectorValue } from './StyleMap/StyleMap';
import type {
  DisplayMode,
  KeyframesFrames,
  SnippetStyle,
  SpaceFont,
  Style,
  StyleCategory,
  StyleTarget,
  StyleVariableCategory,
  StyleVariableValue,
  TagType
} from '@plitzi/sdk-shared';
import type { ReducerActionOrigin } from '@plitzi/sdk-shared/helpers';
import type { ChangeEntry, ChangeStep } from '@plitzi/sdk-shared/history';

export const StyleActions = {
  STYLE_UPDATE: 'STYLE_UPDATE',
  STYLE_STEP: 'STYLE_STEP',
  STYLE_ADD_SELECTOR: 'STYLE_ADD_SELECTOR',
  STYLE_UPDATE_SELECTOR: 'STYLE_UPDATE_SELECTOR',
  STYLE_REMOVE_SELECTOR: 'STYLE_REMOVE_SELECTOR',
  STYLE_REMOVE_SELECTORS: 'STYLE_REMOVE_SELECTORS',
  STYLE_ADD_SELECTOR_VARIABLE: 'STYLE_ADD_SELECTOR_VARIABLE',
  STYLE_UPDATE_SELECTOR_VARIABLE: 'STYLE_UPDATE_SELECTOR_VARIABLE',
  STYLE_REMOVE_SELECTOR_VARIABLE: 'STYLE_REMOVE_SELECTOR_VARIABLE',
  STYLE_ADD_VARIABLE: 'STYLE_ADD_VARIABLE',
  STYLE_UPDATE_VARIABLE: 'STYLE_UPDATE_VARIABLE',
  STYLE_REMOVE_VARIABLE: 'STYLE_REMOVE_VARIABLE',
  STYLE_ADD_FONT: 'STYLE_ADD_FONT',
  STYLE_UPDATE_FONT: 'STYLE_UPDATE_FONT',
  STYLE_REMOVE_FONT: 'STYLE_REMOVE_FONT',
  STYLE_SET_KEYFRAMES: 'STYLE_SET_KEYFRAMES',
  STYLE_REMOVE_KEYFRAMES: 'STYLE_REMOVE_KEYFRAMES',
  STYLE_ADD_SNIPPET: 'STYLE_ADD_SNIPPET',
  STYLE_UPDATE_SETTINGS: 'STYLE_UPDATE_SETTINGS'
} as const;

// `queryFailed` marks the save queue putting back the state a rejected mutation left behind — see `isUserEdit`.
export type StyleReducerActionsBase = ReducerActionOrigin;

export type StyleReducerActions = StyleReducerActionsBase &
  (
    | { type: 'STYLE_UPDATE'; style: Partial<Style> }
    | { type: 'STYLE_STEP'; entries: ChangeEntry[]; step?: ChangeStep }
    | {
        type: 'STYLE_ADD_SELECTOR';
        displayMode: DisplayMode;
        selector: string;
        path?: StyleCategory;
        selectorType: TagType;
        value?: SelectorValue;
        params: StyleTarget;
      }
    | {
        type: 'STYLE_UPDATE_SELECTOR';
        displayMode: DisplayMode;
        selector: string;
        path?: StyleCategory;
        value?: SelectorValue;
        params: StyleTarget & { styleSelector: string };
      }
    | { type: 'STYLE_REMOVE_SELECTOR'; displayMode?: DisplayMode; selector: string }
    | { type: 'STYLE_REMOVE_SELECTORS'; displayMode?: DisplayMode; selectors: string[] }
    | {
        type: 'STYLE_ADD_SELECTOR_VARIABLE' | 'STYLE_UPDATE_SELECTOR_VARIABLE';
        displayMode: DisplayMode;
        selector: string;
        category: StyleVariableCategory;
        name: string;
        value: StyleVariableValue;
      }
    | {
        type: 'STYLE_REMOVE_SELECTOR_VARIABLE';
        displayMode: DisplayMode;
        selector: string;
        category: StyleVariableCategory;
        name: string;
      }
    | {
        type: 'STYLE_ADD_VARIABLE' | 'STYLE_UPDATE_VARIABLE';
        category: StyleVariableCategory;
        name: string;
        value: StyleVariableValue;
      }
    | { type: 'STYLE_REMOVE_VARIABLE'; category: StyleVariableCategory; name: string }
    | { type: 'STYLE_SET_KEYFRAMES'; name: string; frames: KeyframesFrames }
    | { type: 'STYLE_REMOVE_KEYFRAMES'; name: string }
    | { type: 'STYLE_ADD_FONT'; font: SpaceFont }
    | { type: 'STYLE_UPDATE_FONT'; family: string; font: SpaceFont }
    | { type: 'STYLE_REMOVE_FONT'; family: string }
    | { type: 'STYLE_ADD_SNIPPET'; style: SnippetStyle }
    | { type: 'STYLE_UPDATE_SETTINGS'; path: string; value: string }
  );

const StyleReducer = (state: Style, action: StyleReducerActions) => {
  switch (action.type) {
    case StyleActions.STYLE_UPDATE: {
      return { ...state, ...action.style };
    }

    case StyleActions.STYLE_STEP: {
      return replaceEqualDeep(state, stepStyle(state, action.entries));
    }

    // Selector

    case StyleActions.STYLE_ADD_SELECTOR: {
      const { displayMode, selectorType, selector, path, value, params } = action;

      return produce(state, draft => {
        if (StyleMap.addSelector(draft, displayMode, selector, selectorType, path, value, params)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_UPDATE_SELECTOR: {
      const { displayMode, selector, path, value, params } = action;

      return produce(state, draft => {
        if (StyleMap.updateSelector(draft, displayMode, selector, path, value, params)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_REMOVE_SELECTOR: {
      const { displayMode, selector } = action;

      return produce(state, draft => {
        if (StyleMap.removeSelector(draft, displayMode, selector)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_REMOVE_SELECTORS: {
      const { displayMode, selectors } = action;

      return produce(state, draft => {
        const removed = selectors.reduce(
          (changed, selector) => StyleMap.removeSelector(draft, displayMode, selector) || changed,
          false
        );
        if (removed) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    // Selector Variables

    case StyleActions.STYLE_ADD_SELECTOR_VARIABLE: {
      const { displayMode, selector, category, name, value } = action;

      return produce(state, draft => {
        if (StyleMap.addSelectorVariable(draft, displayMode, selector, category, name, value)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_UPDATE_SELECTOR_VARIABLE: {
      const { displayMode, selector, category, name, value } = action;

      return produce(state, draft => {
        if (StyleMap.updateSelectorVariable(draft, displayMode, selector, category, name, value)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_REMOVE_SELECTOR_VARIABLE: {
      const { displayMode, selector, category, name } = action;

      return produce(state, draft => {
        if (StyleMap.removeSelectorVariable(draft, displayMode, selector, category, name)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    // Variables

    case StyleActions.STYLE_ADD_VARIABLE: {
      const { category, name, value } = action;

      return produce(state, draft => {
        if (StyleMap.addVariable(draft, category, name, value)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_UPDATE_VARIABLE: {
      const { category, name, value } = action;

      return produce(state, draft => {
        if (StyleMap.updateVariable(draft, category, name, value)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_REMOVE_VARIABLE: {
      const { category, name } = action;

      return produce(state, draft => {
        if (StyleMap.removeVariable(draft, category, name)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    // Fonts
    //
    // No `generateCache` in any of the three: the manifest says where a family comes FROM, and the compiled
    // stylesheet only ever names it. Nothing in the cache changes when a font is declared or dropped.

    case StyleActions.STYLE_ADD_FONT: {
      const { font } = action;

      return produce(state, draft => {
        StyleMap.addFont(draft, font);
      });
    }

    case StyleActions.STYLE_UPDATE_FONT: {
      const { family, font } = action;

      return produce(state, draft => {
        StyleMap.updateFont(draft, family, font);
      });
    }

    case StyleActions.STYLE_REMOVE_FONT: {
      const { family } = action;

      return produce(state, draft => {
        StyleMap.removeFont(draft, family);
      });
    }

    // Keyframes: compiled into the stylesheet with the rest, so the cache is made again.

    case StyleActions.STYLE_SET_KEYFRAMES: {
      const { name, frames } = action;

      return produce(state, draft => {
        if (StyleMap.setKeyframes(draft, name, frames)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    case StyleActions.STYLE_REMOVE_KEYFRAMES: {
      const { name } = action;

      return produce(state, draft => {
        if (StyleMap.removeKeyframes(draft, name)) {
          set(draft, 'cache', generateCache(draft));
        }
      });
    }

    // Others

    case StyleActions.STYLE_ADD_SNIPPET: {
      const { style } = action;

      return produce(state, draft => {
        // What the space holds stays as it is: the snippet adds the rules and tokens it lacks (`mergeSnippetStyle`).
        const { platform, variables } = mergeSnippetStyle(draft, style);
        draft.platform = platform;
        draft.variables = variables;
        draft.cache = generateCache(draft);
      });
    }

    case StyleActions.STYLE_UPDATE_SETTINGS: {
      const { path, value } = action;

      return produce(state, draft => {
        if (path === 'mode') {
          set(draft, 'mode', value);
        }
      });
    }

    default:
      return state;
  }
};

export default StyleReducer;
