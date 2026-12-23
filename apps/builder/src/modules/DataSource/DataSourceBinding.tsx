import Button from '@plitzi/plitzi-ui/Button';
import ContainerCollapsable from '@plitzi/plitzi-ui/ContainerCollapsable';
import clsx from 'clsx';
import { produce } from 'immer';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { getSourcesByElementId } from '@plitzi/sdk-elements/dataSource';
import { positionalElementId } from '@plitzi/sdk-schema';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { StyleBindingsAllowed } from '@plitzi/sdk-shared/style';
import EmptyState from '@pmodules/App/components/EmptyState';

import BindingSelected from './BindingSelected';
import { CATEGORY_NAMES } from './helpers/categoryNames';
import BindingForm from './models/BindingForm';

import type { Element, ElementBinding, BindingCategory } from '@plitzi/sdk-shared';

const bindingCategories: BindingCategory[] = ['attributes', 'style', 'initialState'];

const CHEVRON = 'text-ui-fg-subtle group-hover:text-ui-fg text-xs';

export type DataSourceBindingProps = {
  id?: string;
  bindings?: Element['definition']['bindings'];
  element: Element;
  onChange?: (bindings: Element['definition']['bindings']) => void;
};

const DataSourceBinding = ({ id = '', bindings, element, onChange }: DataSourceBindingProps) => {
  const [[flat, sourcesDefinition]] = useBuilderStore(['schema.flat', 'sources']);
  const { attributes, definition } = element;
  const [bindingFormValues, setBindingFormValues] = useState<Record<keyof typeof attributes, ElementBinding | null>>(
    () => Object.keys(attributes).reduce((acum, key) => ({ ...acum, [key]: null }), {})
  );
  const sources = useMemo(
    () =>
      Object.values(getSourcesByElementId(sourcesDefinition, flat, id))
        .filter(source => source.meta.source)
        .reduce((acum, source) => ({ ...acum, [source.meta.source as string]: source.meta }), {}),
    [sourcesDefinition, id, flat]
  );

  useEffect(() => {
    setBindingFormValues(Object.keys(attributes).reduce((acum, key) => ({ ...acum, [key]: null }), {}));
  }, [id, attributes]);

  const handleClickAddBinding = useCallback(
    (category: BindingCategory) => () => {
      // A binding id is element-local — nothing outside this element ever names one — so it is minted from its
      // category and only has to dodge the bindings already on this element.
      const taken = new Set(Object.values(bindings ?? {}).flatMap(list => list.map(binding => binding.id)));
      setBindingFormValues(state => ({
        ...state,
        [category]: {
          id: positionalElementId(category, candidate => taken.has(candidate)),
          to: '',
          source: '',
          transformers: [],
          when: undefined,
          enabled: true
        }
      }));
    },
    [bindings]
  );

  const handleClickUpdateBinding = useCallback(
    (category: BindingCategory, id: string) => {
      if (!bindings?.[category]) {
        return;
      }

      const binding = bindings[category].find(bin => bin.id === id);
      if (!binding) {
        return;
      }

      setBindingFormValues({ [category]: binding });
    },
    [bindings]
  );

  const handleClickEnableBinding = useCallback(
    (category: BindingCategory, id: string, isEnabled: boolean) => {
      if (!bindings || !bindings[category]) {
        return;
      }

      onChange?.(
        produce(bindings, draft => {
          if (!draft[category]) {
            return;
          }

          const binding = draft[category].find(bin => bin.id === id);
          if (!binding) {
            return;
          }

          binding.enabled = isEnabled;
        })
      );
    },
    [onChange, bindings]
  );

  const handleClickRemoveBinding = useCallback(
    (category: BindingCategory, id: string) => {
      if (!bindings || !bindings[category]) {
        return;
      }

      onChange?.(
        produce(bindings, draft => {
          if (!draft[category]) {
            return;
          }

          const pos = draft[category].findIndex(binding => binding.id === id);
          if (pos > -1) {
            draft[category].splice(pos, 1);
          }

          if (draft[category].length === 0) {
            Reflect.deleteProperty(draft, category);
          }
        })
      );
    },
    [onChange, bindings]
  );

  const handleClickCloseForm = (category: BindingCategory) => (isSaving: boolean, values?: ElementBinding) => {
    if (isSaving && values) {
      const { id, source, to, transformers, when } = values;
      let finalBingings = bindings as Record<string, ElementBinding[]>;
      if (!bindings || Array.isArray(bindings) || typeof bindings !== 'object') {
        finalBingings = {};
      }

      onChange?.(
        produce(finalBingings, draft => {
          if (!(draft[category] as ElementBinding[] | undefined)) {
            draft[category] = [];
          }

          const index = draft[category].findIndex(b => b.id === id);
          if (index !== -1) {
            // Whether it is on is not the form's to say: left out, a binding turned off came back on.
            const { enabled } = draft[category][index];
            draft[category][index] = {
              id,
              source,
              transformers,
              when,
              to,
              ...(enabled === undefined ? {} : { enabled })
            };

            return;
          }

          draft[category].push({ id, source, transformers, when, to });
        })
      );
    }

    setBindingFormValues(state => ({ ...state, [category]: null }));
  };

  const bindingsAvailables = useMemo(
    () => ({
      attributes: Object.keys(attributes).map(attributeKey => ({ path: attributeKey, label: attributeKey })),
      style: StyleBindingsAllowed,
      initialState: [
        { path: 'visibility', label: 'Visibility' },
        ...Object.keys(definition.styleSelectors).flatMap(styleSelector => [
          { path: `styleSelectors.${styleSelector}`, label: `Style selector: ${styleSelector}` },
          { path: 'styleVariant', label: 'Style variant' }
        ])
      ]
    }),
    [attributes, definition]
  );

  if (Object.keys(sources).length === 0) {
    return (
      <EmptyState
        size="panel"
        icon="fa-solid fa-plug"
        title="No data reaches this element"
        description="Put it inside an API container or a list, or add a variable: what they hold can then be bound here."
      />
    );
  }

  const isBound = bindingCategories.some(category => (bindings?.[category]?.length ?? 0) > 0);

  return (
    <div className="flex flex-col">
      {!isBound && (
        <p className="border-ui-line text-ui-fg-muted border-b px-3 pt-1 pb-3 text-xs leading-relaxed">
          Fill this element from data instead of typing it: a record, a variable, the visitor or the address.
        </p>
      )}
      {bindingCategories.map(category => {
        const all = bindings?.[category] ?? [];
        const list = all.filter(({ id }) => id && id !== bindingFormValues[category]?.id);

        return (
          // The words of the element are what is bound first: with nothing bound, its section is the one open.
          <ContainerCollapsable key={`${id}_${category}`} collapsed={isBound ? !all.length : category !== 'attributes'}>
            <ContainerCollapsable.Header
              className="group hover:bg-ui-raised border-ui-line h-9 border-b px-3 transition-colors duration-150"
              title={<span className="text-ui-fg text-[13px] font-semibold">{CATEGORY_NAMES[category]}</span>}
              placement="right"
              iconCollapsed={<i className={clsx(CHEVRON, 'fa-solid fa-angle-down')} />}
              iconExpanded={<i className={clsx(CHEVRON, 'fa-solid fa-angle-up')} />}
            >
              {all.length > 0 && <span className="text-ui-fg-subtle text-xs">{all.length}</span>}
            </ContainerCollapsable.Header>
            <ContainerCollapsable.Content className="border-ui-line flex flex-col gap-2 border-b px-3 py-3">
              {list.map(({ id, source, to, transformers, when, enabled }) => (
                <BindingSelected
                  key={id}
                  id={id}
                  sources={sources}
                  category={category}
                  source={source}
                  to={to}
                  transformers={transformers}
                  when={when}
                  enabled={enabled}
                  onEnable={handleClickEnableBinding}
                  onUpdate={handleClickUpdateBinding}
                  onRemove={handleClickRemoveBinding}
                />
              ))}
              {bindingFormValues[category] ? (
                <div className="border-ui-line-strong rounded-lg border p-3">
                  <BindingForm
                    // Another binding opened while this one is: a form of its own, never this one's values under it.
                    key={bindingFormValues[category].id}
                    element={element}
                    value={bindingFormValues[category]}
                    category={category}
                    onClose={handleClickCloseForm(category)}
                    attributes={bindingsAvailables[category]}
                    sources={sources}
                  />
                </div>
              ) : (
                <Button onClick={handleClickAddBinding(category)} size="xs" intent="secondary" iconPlacement="before">
                  <Button.Icon icon="fa-solid fa-plus" />
                  Add binding
                </Button>
              )}
            </ContainerCollapsable.Content>
          </ContainerCollapsable>
        );
      })}
    </div>
  );
};

export default DataSourceBinding;
