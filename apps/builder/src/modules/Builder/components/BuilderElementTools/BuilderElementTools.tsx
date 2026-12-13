import { get } from '@plitzi/plitzi-ui/helpers';
import useStateDebounce from '@plitzi/plitzi-ui/hooks/useStateDebounce';
import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import clsx from 'clsx';
import { use, useMemo, useCallback, useRef } from 'react';

import { elementIdConflict } from '@plitzi/sdk-schema';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { StyleInspector } from '@plitzi/sdk-style/builder';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import DataSourceBinding from '@pmodules/DataSource/DataSourceBinding';
import { LockNotice } from '@pmodules/DesignSystem';
import Interactions from '@pmodules/Interactions/Interactions';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import BuilderBreadcrumb from '../BuilderBreadcrumb';
import ElementContentSettings from './ElementContentSettings';
import ElementDefinitionSettings from './ElementDefinitionSettings';
import ElementMotion from './ElementMotion';
import ElementSettings from './ElementSettings';
import NothingSelected from './NothingSelected';

import type { ComponentDefinition, Element } from '@plitzi/sdk-shared';
import type { ViewTab } from '@pmodules/App/components/ViewTabs';

/** `undefined` removes the key rather than storing it: an absent field is how an instance defers to its type. */
const withKey = <T extends object>(state: T, key: string, value: unknown): T => {
  const next = { ...state, [key]: value };
  if (value === undefined) {
    Reflect.deleteProperty(next, key);
  }

  return next;
};

/** What an element's tools are, in the order the panel lists them. */
const ELEMENT_TOOLS: ViewTab<string>[] = [
  { id: 'style', label: 'Style', icon: 'fa-solid fa-paintbrush' },
  { id: 'settings', label: 'Settings', icon: 'fa-solid fa-sliders' },
  { id: 'bindings', label: 'Bindings', icon: 'fa-solid fa-plug' },
  { id: 'motion', label: 'Motion', icon: 'fa-solid fa-wave-square' },
  { id: 'interactions', label: 'Interactions', icon: 'fa-solid fa-bolt' }
];

export type BuilderElementToolsProps = {
  initialTab?: string;
};

const BuilderElementTools = ({ initialTab = 'style' }: BuilderElementToolsProps) => {
  const [selected, setSelected] = useStorage('builder-state.elementTools.tabSelected', initialTab);
  const { builderHandler } = use(BuilderContext);
  const { may, holding } = useSpaceAccess();
  const [[selector, elementSelected], setSelector] = useBuilderStore(['selector', 'elementSelected']);
  const [displayMode] = useBuilderStore('displayMode');
  const [[selectors = undefined, element = undefined]] = useBuilderStore([
    `style.platform.${displayMode}`,
    `schema.flat.${elementSelected}`
  ]);
  const { componentDefinitions } = use(ComponentContext);
  const getSchemaFlat = useBuilderStoreGetter('schema.flat');
  const [declaredFlags] = useBuilderStore('schema.flags');
  const flagNames = useMemo(() => Object.keys(declaredFlags ?? {}), [declaredFlags]);
  const attributes = useMemo(() => get(element, 'attributes', {} as Element['attributes']), [element]);
  const definition = useMemo(() => get(element, 'definition', {} as Element['definition']), [element]);
  const elementRef = useRef(element);
  elementRef.current = element;

  const styleSelectorsAvailables = useMemo(
    () => Object.keys(get(componentDefinitions.current, `${element?.definition.type}.definition.styleSelectors`, {})),
    [componentDefinitions, element?.definition.type]
  );

  // The registry's type promises a definition for every key; a remote plugin that has not loaded yet has none.
  const registered = componentDefinitions.current[definition.type] as ComponentDefinition | undefined;
  const declared = registered?.definition;

  const handleClickListItems = useCallback((item: string) => setSelected(item), [setSelected]);

  const [tempAttributes, setTempAttributes] = useStateDebounce(
    attributes,
    useCallback(
      (state: Element['attributes']) =>
        builderHandler('schemaUpdateElement', { ...elementRef.current, attributes: state }),
      [builderHandler]
    ),
    500
  );

  const [tempDefinition, setTempDefinition] = useStateDebounce(
    definition,
    useCallback(
      (state: Element['definition']) =>
        builderHandler('schemaUpdateElement', { ...elementRef.current, definition: state }),
      [builderHandler]
    ),
    500
  );

  const handleChange = useCallback(
    (key: string, value: string | boolean | number | object | undefined, isDefinition = false) => {
      if (isDefinition) {
        setTempDefinition((state: Element['definition']) => withKey(state, key, value));
      } else {
        setTempAttributes((state: Element['attributes']) => withKey(state, key, value));
      }
    },
    [setTempAttributes, setTempDefinition]
  );

  const getNameConflict = useCallback(
    (id: string) => elementIdConflict(getSchemaFlat(), id, elementSelected),
    [getSchemaFlat, elementSelected]
  );

  const handleRename = useCallback(
    (id: string) => builderHandler('schemaRenameElement', elementRef.current?.id, id),
    [builderHandler]
  );

  const handleChangeBinding = useCallback(
    (bindings: Element['definition']['bindings']) => {
      if (!element) {
        return;
      }

      const { definition } = element;
      builderHandler('schemaUpdateElement', { ...element, definition: { ...definition, bindings } });
    },
    [builderHandler, element]
  );

  const handleChangeInteractions = useCallback(
    (interactions: Element['definition']['interactions']) => {
      if (!element) {
        return;
      }

      const { definition } = element;
      builderHandler('schemaUpdateElement', {
        ...element,
        definition: { ...definition, interactions }
      });
    },
    [builderHandler, element]
  );

  if (!element) {
    return <NothingSelected />;
  }

  // A role that may not change the design: the element's content alone — editable, or shown to a viewer.
  if (!may('spaceUpdate')) {
    return (
      <div className="mt-2 flex min-w-0 grow flex-col gap-2">
        <BuilderBreadcrumb limit={4} />
        <div className="flex grow basis-0 flex-col overflow-y-auto">
          <ElementContentSettings
            key={elementSelected}
            type={element.definition.type}
            registered={registered}
            attributes={tempAttributes}
            readOnly={!may('spaceContent')}
            underReview={holding !== undefined}
            onChange={handleChange}
          />
        </div>
      </div>
    );
  }

  const {
    definition: { type, bindings, interactions }
  } = element;

  return (
    <div className={clsx('mt-2 flex min-w-0 grow flex-col gap-2', { [`element-${type}`]: type })}>
      <BuilderBreadcrumb limit={4} />
      <div className="px-2">
        <ViewTabs
          tabs={ELEMENT_TOOLS}
          selected={selected}
          onSelect={handleClickListItems}
          dense
          label="Element tools"
        />
      </div>
      <div className="flex grow basis-0 flex-col overflow-y-auto">
        {selected === 'style' && <LockNotice what="classes and tokens" />}
        {selected === 'style' && (
          <StyleInspector
            displayMode={displayMode}
            selectors={selectors}
            value={selector}
            mode="element"
            element={element}
            componentType={element.definition.type}
            styleSelectors={tempDefinition.styleSelectors}
            styleSelectorsAvailables={styleSelectorsAvailables}
            onChange={setSelector}
          />
        )}
        {selected === 'settings' && (
          <div className="flex grow basis-0 flex-col gap-2 px-2">
            <ElementDefinitionSettings
              key={elementSelected}
              definition={tempDefinition}
              canHoldItems={Array.isArray(declared?.items)}
              declaredLoadStrategy={declared?.loadStrategy}
              flagNames={flagNames}
              id={element.id}
              getNameConflict={getNameConflict}
              onUpdate={handleChange}
              onRename={handleRename}
            />
            <ElementSettings
              attributes={tempAttributes}
              id={elementSelected}
              type={type}
              runtime={tempDefinition.runtime}
              handleChange={handleChange}
            />
          </div>
        )}
        {selected === 'bindings' && (
          <DataSourceBinding
            onChange={handleChangeBinding}
            id={elementSelected}
            bindings={bindings}
            element={element}
          />
        )}
        {selected === 'motion' && (
          <ElementMotion
            key={elementSelected}
            motion={tempDefinition.motion}
            canHoldItems={Array.isArray(declared?.items)}
            isPage={type === 'page'}
            onUpdate={handleChange}
          />
        )}
        {selected === 'interactions' && (
          <Interactions id={element.id} interactions={interactions} onChange={handleChangeInteractions} />
        )}
      </div>
    </div>
  );
};

export default BuilderElementTools;
