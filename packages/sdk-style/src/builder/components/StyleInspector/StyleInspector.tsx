import useDidUpdateEffect from '@plitzi/plitzi-ui/hooks/useDidUpdateEffect';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Icon from '@plitzi/plitzi-ui/Icon';
import Select from '@plitzi/plitzi-ui/Select';
import Select2 from '@plitzi/plitzi-ui/Select2';
import { clsx } from 'clsx';
import { produce } from 'immer';
import { use, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { get, set } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore, useBuilderStoreSync } from '@plitzi/sdk-shared/store';
import { canonicalCondition, isParentAncestor } from '@plitzi/sdk-shared/style';

import Selector from '../Selector';
import AncestorRules from './components/AncestorRules';
import { FIELD_EDGES, QUIET_FIELDS } from './components/CategoryRows';
import TargetSummary from './components/TargetSummary';
import {
  ancestorClasses,
  ancestorConditions,
  ancestorOptions,
  ancestorRemovals,
  conditionOptions,
  pseudoOptions,
  moreTargetsHint,
  STYLE_STATE_OPTIONS,
  targetParts,
  unusedAncestors
} from './helpers';
import Inspector from './Inspector';

import type { AncestorCondition } from './helpers';
import type { SelectorValue } from '../Selector';
import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';
import type { DisplayMode, Element, StyleItem, StylePseudo, StyleState, TagType } from '@plitzi/sdk-shared';

export type StyleInspectorProps = {
  displayMode: DisplayMode;
  selectors?: Record<string, StyleItem>;
  value?: string;
  element?: Element;
  componentType?: string;
  mode?: 'element' | 'manager';
  styleSelectors?: Record<string, string>;
  styleSelectorsAvailables?: string[];
  componentSubTypesAvailables?: string[];
  allowStyleSelector?: boolean;
  allowStyleState?: boolean;
  allowStyleVariant?: boolean;
  onChange?: (selector?: string) => void;
};

const StyleInspector = ({
  displayMode,
  selectors,
  value,
  element,
  mode = 'element',
  componentType,
  styleSelectors,
  styleSelectorsAvailables,
  componentSubTypesAvailables,
  allowStyleSelector = true,
  allowStyleState = true,
  allowStyleVariant = true,
  onChange
}: StyleInspectorProps) => {
  const [componentSubType, setComponentSubType] = useState<string | undefined>(undefined);
  const [styleSelector, setStyleSelector] = useState('base');
  const [styleVariant, setStyleVariant] = useState<string | undefined>(undefined);
  const [styleState, setStyleState] = useState<StyleState | undefined>(undefined);
  useBuilderStoreSync('styleSelector', styleSelector, { enabled: mode === 'element' });
  useBuilderStoreSync('styleVariant', styleVariant, { enabled: mode === 'element' });
  const [styleAncestor, setStyleAncestor] = useState<string | undefined>(undefined);
  const [stylePseudo, setStylePseudo] = useState<StylePseudo | undefined>(undefined);
  const [styleCondition, setStyleCondition] = useState<string | undefined>(undefined);
  useBuilderStoreSync('styleState', styleState, { enabled: mode === 'element' });
  useBuilderStoreSync('styleAncestor', styleAncestor, { enabled: mode === 'element' });
  useBuilderStoreSync('stylePseudo', stylePseudo, { enabled: mode === 'element' });
  useBuilderStoreSync('styleCondition', styleCondition, { enabled: mode === 'element' });
  const [[flat, platform]] = useBuilderStore(['schema.flat', 'style.platform']);
  const [moreTargets, setMoreTargets] = useStorage('builder-state.styleInspector.moreTargets', false);
  const { builderHandler } = use(BuilderContext);
  const selectorName = useMemo(() => get(styleSelectors, styleSelector, ''), [styleSelectors, styleSelector]);
  const elementType = element?.definition.type;
  const selectorsFiltered = useMemo(
    () =>
      Object.values(selectors ?? {}).filter(item =>
        // By type among the types' styles, by name among the classes: a class called `button` is not every button's.
        item.type === 'element'
          ? (item.componentType ?? item.name) === elementType
          : selectorName.split(' ').includes(item.name)
      ),
    [selectors, elementType, selectorName]
  );
  const selector = useMemo<StyleItem | undefined>(
    () => (value ? get(selectors, value) : undefined),
    [selectors, value]
  );
  const configuredAncestors = selector?.attributes[styleSelector]?.ancestors;
  // In the Style Manager there is no element to look around, so any class of the space can be the ancestor
  const ancestorCandidates = useMemo(
    () =>
      mode === 'element'
        ? ancestorClasses(flat, element)
        : Object.values(selectors ?? {})
            .filter(item => item.type === 'class' && item.name !== value)
            .map(item => item.name)
            .sort((a, b) => a.localeCompare(b)),
    [element, flat, mode, selectors, value]
  );
  const ancestors = useMemo(
    () => ancestorOptions(ancestorCandidates, configuredAncestors),
    [ancestorCandidates, configuredAncestors]
  );
  const conditions = useMemo(() => ancestorConditions(configuredAncestors), [configuredAncestors]);
  const unused = useMemo(() => (selector ? unusedAncestors(flat, selector) : new Set<string>()), [flat, selector]);
  const ancestorPlaceholder = useMemo(() => {
    const count = Object.keys(configuredAncestors ?? {}).length;

    return count ? `When an ancestor is… (${count} set)` : 'When an ancestor is…';
  }, [configuredAncestors]);
  // With an ancestor, the variants on offer are that class's own, plus any already styled against it
  const variants = useMemo(() => {
    const block = selector?.attributes[styleSelector];
    const names = styleAncestor
      ? [
          ...Object.keys(selectors?.[styleAncestor]?.attributes.base.variants ?? {}),
          ...Object.keys(block?.ancestors?.[styleAncestor]?.variants ?? {})
        ]
      : Object.keys(block?.variants ?? {});

    return [...new Set(names)].map(variant => ({ label: variant, value: variant }));
  }, [selector?.attributes, selectors, styleAncestor, styleSelector]);
  const pseudos = useMemo(
    () => pseudoOptions(selector?.attributes[styleSelector]),
    [selector?.attributes, styleSelector]
  );
  const conditionChoices = useMemo(
    () => conditionOptions(selector?.attributes[styleSelector]),
    [selector?.attributes, styleSelector]
  );
  // The parent is named by its state, never by a variant: the variant picker goes while it is the ancestor
  const parentPicked = !!styleAncestor && isParentAncestor(styleAncestor);
  // The three rarer ways to aim a rule fold away — but never while one of them is what is being edited.
  const targetInUse = !!styleAncestor || !!stylePseudo || !!styleCondition;
  const showMoreTargets = moreTargets || targetInUse;
  const parts = targetParts({ styleSelector, styleVariant, styleState, styleAncestor, stylePseudo, styleCondition });

  const aimAtPlainRules = useCallback(() => {
    setStyleState(undefined);
    setStyleVariant(undefined);
    setStyleAncestor(undefined);
    setStylePseudo(undefined);
    setStyleCondition(undefined);
  }, []);

  const pickLastClass = (part: string) => onChange?.(get(styleSelectors, part, '').split(' ').at(-1) ?? '');

  // Another element selected: the inspector starts again on its base selector, with nothing narrowed — read in the
  // mode it is in then, which changing the mode alone does not redo.
  const startOnSelector = useEffectEvent(() => {
    setStyleSelector('base');
    if (mode !== 'element') {
      return;
    }

    pickLastClass('base');
    aimAtPlainRules();
    setComponentSubType(undefined);
  });

  const subject = mode === 'element' ? element?.id : value;
  useEffect(() => startOnSelector(), [onChange, subject]);

  // The same element with other classes: what the inspector is aimed at stays. The first value of a hover makes the
  // element its class, and starting over there sent the next one to the plain rules.
  const followClasses = useEffectEvent(() => {
    if (mode !== 'element' || value === componentType) {
      return;
    }

    if (!value || !get(styleSelectors, styleSelector, '').split(' ').includes(value)) {
      pickLastClass(styleSelector);
    }
  });

  const lastClassesRef = useRef(styleSelectors);
  useEffect(() => {
    if (lastClassesRef.current !== styleSelectors) {
      lastClassesRef.current = styleSelectors;
      followClasses();
    }
  }, [styleSelectors]);

  useDidUpdateEffect(() => {
    if (mode !== 'element') {
      return;
    }

    if (value !== element?.definition.type) {
      pickLastClass(styleSelector);
    }

    aimAtPlainRules();
    setComponentSubType(undefined);
  }, [styleSelector]);

  // From one class to another. Between a class and none it is the same edit going on: its first value, or its undo.
  const lastValueRef = useRef(value);
  useDidUpdateEffect(() => {
    const lastValue = lastValueRef.current;
    lastValueRef.current = value;
    if (!lastValue || !value) {
      return;
    }

    aimAtPlainRules();
    setComponentSubType(undefined);
  }, [value]);

  const handleAddSelector = useCallback(
    (selector: SelectorValue, isDuplicated: boolean, originalSelector?: SelectorValue) => {
      if (isDuplicated && !originalSelector) {
        return;
      }

      const { name, type } = selector;
      if (!isDuplicated && name !== '' && !selectors?.[name]) {
        builderHandler('styleAddSelector', displayMode, name, type, undefined, undefined, {
          styleSelector,
          componentType: type === 'element' ? componentType : undefined
        });
      } else if (
        isDuplicated &&
        originalSelector &&
        originalSelector.name !== name &&
        selectors?.[originalSelector.name] &&
        !(selectors[name] as StyleItem | undefined)
      ) {
        builderHandler(
          'styleAddSelector',
          displayMode,
          name,
          type,
          undefined,
          get(selectors, `${originalSelector.name}.attributes.${styleSelector}.default`, {}),
          { styleSelector, componentType: type === 'element' ? componentType : undefined }
        );
      }
    },
    [builderHandler, componentType, displayMode, selectors, styleSelector]
  );

  const handleSelectSelector = useCallback(
    (selector?: Pick<StyleItem, 'name' | 'type'>) => {
      if (!selector || (value && value === selector.name)) {
        onChange?.(undefined);

        return;
      }

      onChange?.(selector.name);
    },
    [onChange, value]
  );

  const handleChangeSelector = useCallback(
    (value: string) => {
      if (!element) {
        return;
      }

      builderHandler(
        'schemaUpdateElement',
        produce(element, draft => {
          set(draft, `definition.styleSelectors.${styleSelector}`, value);
        })
      );
    },
    [element, builderHandler, styleSelector]
  );

  const handleRemoveSelector = useCallback(
    (selectorRemoved: { name: string; type: TagType }) => {
      // The class itself, so at every width it has rules at.
      builderHandler('styleRemoveSelector', undefined, selectorRemoved.name);
    },
    [builderHandler]
  );

  const handleToggleMoreTargets = useCallback(() => setMoreTargets(state => !state), [setMoreTargets]);

  const handleResetTarget = useCallback(() => {
    setStyleSelector('base');
    aimAtPlainRules();
  }, [aimAtPlainRules]);

  const handleChangeComponentSubType = useCallback((value: string) => setComponentSubType(value), []);

  const handleChangeStyleSelector = useCallback((value: string) => {
    setStyleSelector(value);
  }, []);

  const handleChangeStyleState = useCallback(
    (option?: Exclude<Option, OptionGroup>) => setStyleState(option?.value as StyleState),
    []
  );

  const handleChangeStyleAncestor = useCallback((option?: Exclude<Option, OptionGroup>) => {
    setStyleAncestor(option?.value);
    setStyleState(undefined);
    setStyleVariant(undefined);
    // An ancestor's rules are the element's own, never a pseudo-element's, and not under a condition
    setStylePseudo(undefined);
    setStyleCondition(undefined);
  }, []);

  const handleChangeStylePseudo = useCallback(
    (option?: Exclude<Option, OptionGroup>) => setStylePseudo(option?.value as StylePseudo | undefined),
    []
  );

  const handleChangeStyleCondition = useCallback((option?: Exclude<Option, OptionGroup>) => {
    const condition = option ? canonicalCondition(option.value) : undefined;
    // A typed condition that is not one is not picked: there is nothing it could be written as
    if (option && !condition) {
      return;
    }

    setStyleCondition(condition);
    if (condition) {
      setStyleVariant(undefined);
      setStyleAncestor(undefined);
    }
  }, []);

  const handleRemoveStyleCondition = useCallback(
    (option: Exclude<Option, OptionGroup>) => {
      if (option.value === styleCondition) {
        setStyleCondition(undefined);
        setStyleState(undefined);
      }

      if (!selector?.attributes[styleSelector]?.conditions?.[option.value]) {
        return;
      }

      builderHandler('styleUpdateSelector', displayMode, selector.name, undefined, undefined, {
        styleSelector,
        styleCondition: option.value,
        componentType: selector.componentType
      });
    },
    [builderHandler, displayMode, selector, styleCondition, styleSelector]
  );

  const handleRemoveStyleAncestor = useCallback(
    (option: Exclude<Option, OptionGroup>) => {
      if (option.value === styleAncestor) {
        setStyleAncestor(undefined);
        setStyleState(undefined);
        setStyleVariant(undefined);
      }

      if (!selector?.attributes[styleSelector]?.ancestors?.[option.value]) {
        return;
      }

      builderHandler('styleUpdateSelector', displayMode, selector.name, undefined, undefined, {
        styleSelector,
        styleAncestor: option.value,
        componentType: selector.componentType
      });
    },
    [builderHandler, displayMode, selector, styleAncestor, styleSelector]
  );

  const handleSelectCondition = useCallback((condition: AncestorCondition) => {
    setStyleAncestor(condition.ancestor);
    setStyleVariant(condition.variant);
    setStyleState(condition.state);
    setStylePseudo(undefined);
    setStyleCondition(undefined);
  }, []);

  const handleRemoveCondition = useCallback(
    (condition: AncestorCondition) => {
      if (!selector) {
        return;
      }

      const { ancestor, state, variant } = condition;
      if (ancestor === styleAncestor && state === styleState && variant === styleVariant) {
        setStyleState(undefined);
        setStyleVariant(undefined);
      }

      // The rules that hold inside the ancestor always are cleared with an empty set: no value would purge it all
      builderHandler('styleUpdateSelector', displayMode, selector.name, undefined, state || variant ? undefined : {}, {
        styleSelector,
        styleAncestor: ancestor,
        styleState: state,
        styleVariant: variant,
        componentType: selector.componentType
      });
    },
    [builderHandler, displayMode, selector, styleAncestor, styleSelector, styleState, styleVariant]
  );

  const handleRemoveUnused = useCallback(() => {
    if (!selector) {
      return;
    }

    if (styleAncestor && unused.has(styleAncestor)) {
      setStyleAncestor(undefined);
      setStyleState(undefined);
      setStyleVariant(undefined);
    }

    for (const removal of ancestorRemovals(platform, selector.name, unused)) {
      builderHandler('styleUpdateSelector', removal.displayMode, selector.name, undefined, undefined, {
        styleSelector: removal.styleSelector,
        styleAncestor: removal.styleAncestor,
        componentType: selector.componentType
      });
    }
  }, [builderHandler, platform, selector, styleAncestor, unused]);

  const handleChangeStyleVariant = useCallback((option?: Exclude<Option, OptionGroup>) => {
    setStyleVariant(option?.value);
    // A condition holds the class's own rules, not a variant's
    if (option) {
      setStyleCondition(undefined);
    }
  }, []);

  const handleRemoveStyleVariant = useCallback(
    (option: Exclude<Option, OptionGroup>) => {
      if (styleState) {
        setStyleState(undefined);
      }

      if (option.value === styleVariant) {
        setStyleVariant(undefined);
      }

      builderHandler('styleUpdateSelector', displayMode, selector?.name, undefined, undefined, {
        styleSelector,
        styleVariant: option.value,
        styleAncestor,
        componentType: selector?.componentType
      });
    },
    [
      builderHandler,
      displayMode,
      selector?.componentType,
      selector?.name,
      styleSelector,
      styleState,
      styleVariant,
      styleAncestor
    ]
  );

  // A class the builder named after its element (`container-2f16`) reads as the element's label: the id says nothing.
  const classLabels = useMemo(
    () => (element?.definition.label ? { [element.id]: element.definition.label } : undefined),
    [element?.id, element?.definition.label]
  );

  const hasControls =
    allowStyleVariant || allowStyleState || !!styleSelectorsAvailables?.length || !!componentSubTypesAvailables?.length;

  return (
    <div className="flex w-full grow flex-col gap-2">
      <div className="flex w-full flex-col gap-2 px-3">
        {mode === 'element' && (
          <Selector
            className="min-h-0 w-full"
            value={selectorName}
            selectors={selectors}
            selector={selector}
            componentType={componentType}
            labels={classLabels}
            onAdd={handleAddSelector}
            onChange={handleChangeSelector}
            onRemove={handleRemoveSelector}
            onSelectorSelected={handleSelectSelector}
          />
        )}
        {hasControls && (
          <div
            className={clsx('flex w-full items-center gap-2', QUIET_FIELDS, FIELD_EDGES, {
              'mt-2': mode === 'manager'
            })}
          >
            {!!componentSubTypesAvailables?.length && (
              <Select
                className="grow basis-0"
                size="xs"
                value={componentSubType}
                onChange={handleChangeComponentSubType}
              >
                {componentSubTypesAvailables.map(subType => (
                  <option key={subType} value={subType}>
                    {subType}
                  </option>
                ))}
              </Select>
            )}
            {allowStyleSelector && styleSelectorsAvailables && styleSelectorsAvailables.length > 1 && (
              <Select className="grow basis-0" size="xs" onChange={handleChangeStyleSelector} value={styleSelector}>
                {styleSelectorsAvailables.map(selectorKey => (
                  <option key={selectorKey} value={selectorKey}>
                    {selectorKey}
                  </option>
                ))}
              </Select>
            )}
            {allowStyleVariant && !parentPicked && (
              <div className="grow basis-0">
                <Select2
                  className="grow basis-0"
                  value={styleVariant}
                  options={variants}
                  placeholder="Variant"
                  size="xs"
                  allowCreateOptions
                  allowRemoveOptions
                  clearable
                  onChange={handleChangeStyleVariant}
                  onRemove={handleRemoveStyleVariant}
                />
              </div>
            )}
            {allowStyleState && (
              <div className="grow basis-0">
                <Select2
                  className="grow basis-0"
                  value={styleState}
                  options={STYLE_STATE_OPTIONS}
                  placeholder="State"
                  size="xs"
                  clearable
                  onChange={handleChangeStyleState}
                />
              </div>
            )}
            {allowStyleState && (
              <Icon
                className={clsx('shrink-0 cursor-pointer rounded-sm p-1 text-xs', {
                  'bg-primary-500/15 text-primary-600 dark:text-primary-300': showMoreTargets,
                  'text-ui-fg-subtle hover:text-ui-fg': !showMoreTargets
                })}
                icon="fa-solid fa-crosshairs"
                title={moreTargetsHint(targetInUse, showMoreTargets)}
                onClick={targetInUse ? undefined : handleToggleMoreTargets}
              />
            )}
          </div>
        )}
        {hasControls && allowStyleState && showMoreTargets && !!ancestors.length && (
          <Select2
            className={clsx('w-full', QUIET_FIELDS)}
            value={styleAncestor}
            options={ancestors}
            placeholder={ancestorPlaceholder}
            size="xs"
            clearable
            allowRemoveOptions
            onChange={handleChangeStyleAncestor}
            onRemove={handleRemoveStyleAncestor}
          />
        )}
        {hasControls && allowStyleState && showMoreTargets && !styleAncestor && (
          <div className={clsx('flex w-full items-center gap-2', QUIET_FIELDS, FIELD_EDGES)}>
            <div className="grow basis-0">
              <Select2
                className="grow basis-0"
                value={stylePseudo}
                options={pseudos}
                placeholder="Pseudo-element"
                size="xs"
                clearable
                onChange={handleChangeStylePseudo}
              />
            </div>
            <div className="grow basis-0">
              <Select2
                className="grow basis-0"
                value={styleCondition}
                options={conditionChoices}
                placeholder="Condition"
                size="xs"
                clearable
                allowCreateOptions
                allowRemoveOptions
                onChange={handleChangeStyleCondition}
                onRemove={handleRemoveStyleCondition}
              />
            </div>
          </div>
        )}
        {allowStyleState && conditions.length > 0 && (
          <AncestorRules
            conditions={conditions}
            unused={unused}
            activeAncestor={styleAncestor}
            activeState={styleState}
            activeVariant={styleVariant}
            onSelect={handleSelectCondition}
            onRemove={handleRemoveCondition}
            onRemoveUnused={handleRemoveUnused}
          />
        )}
        {(parts.length > 0 || displayMode !== 'desktop') && (
          <TargetSummary
            selectorName={value}
            parts={parts}
            displayMode={displayMode}
            onReset={parts.length > 0 ? handleResetTarget : undefined}
          />
        )}
      </div>
      <div className="border-ui-line flex grow basis-0 flex-col overflow-auto border-t">
        <Inspector
          selectors={selectorsFiltered}
          componentType={componentType}
          selectorName={value}
          selector={selector}
          styleSelector={styleSelector}
          styleState={styleState}
          styleVariant={styleVariant}
          styleAncestor={styleAncestor}
          stylePseudo={stylePseudo}
          styleCondition={styleCondition}
          element={element}
          displayMode={displayMode}
          mode={mode}
        />
      </div>
    </div>
  );
};

export default StyleInspector;
