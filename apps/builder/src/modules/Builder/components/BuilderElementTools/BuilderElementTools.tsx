import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import clsx from 'clsx';
import { use, useMemo, useCallback } from 'react';

import { elementIdConflict } from '@plitzi/sdk-schema';
import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { get } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore, useBuilderStoreGetter } from '@plitzi/sdk-shared/store';
import { selectorsAtWidth } from '@plitzi/sdk-style';
import { StyleInspector } from '@plitzi/sdk-style/builder';
import ViewTabs from '@pmodules/App/components/ViewTabs';
import DataSourceBinding from '@pmodules/DataSource/DataSourceBinding';
import { LockNotice } from '@pmodules/DesignSystem';
import Interactions from '@pmodules/Interactions/Interactions';
import ElementIssues from '@pmodules/Space/components/ElementIssues';
import { useSpaceAccess } from '@pmodules/Space/hooks/useSpaceEntitlements';

import BuilderBreadcrumb from '../BuilderBreadcrumb';
import ElementContentSettings from './ElementContentSettings';
import ElementDefinitionSettings from './ElementDefinitionSettings';
import ElementMotion from './ElementMotion';
import ElementPageSettings from './ElementPageSettings';
import ElementSettings from './ElementSettings';
import NothingSelected from './NothingSelected';
import useElementEdits from '../../hooks/useElementEdits';
import { ELEMENT_TOOLS_TAB_KEY } from '../../panel';

import type { ComponentDefinition, Element, ElementInteraction } from '@plitzi/sdk-shared';
import type { ViewTab } from '@pmodules/App/components/ViewTabs';

/** What an element's tools are, in the order the panel lists them. */
const ELEMENT_TOOLS: ViewTab<string>[] = [
  { id: 'style', label: 'Style', icon: 'fa-solid fa-paintbrush' },
  { id: 'settings', label: 'Settings', icon: 'fa-solid fa-sliders' },
  { id: 'bindings', label: 'Bindings', icon: 'fa-solid fa-plug' },
  { id: 'motion', label: 'Motion', icon: 'fa-solid fa-wave-square' },
  { id: 'interactions', label: 'Interactions', icon: 'fa-solid fa-bolt' }
];

const isSubmitTrigger = ({ type, action }: ElementInteraction): boolean => type === 'trigger' && action === 'onSubmit';

export type BuilderElementToolsProps = {
  initialTab?: string;
};

const BuilderElementTools = ({ initialTab = 'style' }: BuilderElementToolsProps) => {
  const [selected, setSelected] = useStorage(ELEMENT_TOOLS_TAB_KEY, initialTab);
  const { builderHandler } = use(BuilderContext);
  const { may, holding } = useSpaceAccess();
  const [[selector, elementSelected], setSelector] = useBuilderStore(['selector', 'elementSelected']);
  const [displayMode] = useBuilderStore('displayMode');
  const [[platform, element = undefined]] = useBuilderStore(['style.platform', `schema.flat.${elementSelected}`]);
  const selectors = useMemo(() => selectorsAtWidth(platform, displayMode), [platform, displayMode]);
  const { componentDefinitions } = use(ComponentContext);
  const getSchemaFlat = useBuilderStoreGetter('schema.flat');
  const [declaredFlags] = useBuilderStore('schema.flags');
  const flagNames = useMemo(() => Object.keys(declaredFlags ?? {}), [declaredFlags]);
  const elementId = element?.id;
  const { attributes, definition, edit, save } = useElementEdits(element);

  const styleSelectorsAvailables = useMemo(
    () => Object.keys(get(componentDefinitions.current, `${element?.definition.type}.definition.styleSelectors`, {})),
    [componentDefinitions, element?.definition.type]
  );

  // The registry's type promises a definition for every key; a remote plugin that has not loaded yet has none.
  const registered = componentDefinitions.current[element?.definition.type ?? ''] as ComponentDefinition | undefined;
  const declared = registered?.definition;

  const handleClickListItems = useCallback((item: string) => setSelected(item), [setSelected]);

  const getNameConflict = useCallback(
    (id: string) => elementIdConflict(getSchemaFlat(), id, elementSelected),
    [getSchemaFlat, elementSelected]
  );

  const handleRename = useCallback(
    (id: string) => {
      if (elementId === undefined) {
        return;
      }

      // What waits is saved under the name it was typed under: after the rename no element answers to it.
      save();
      builderHandler('schemaRenameElement', elementId, id);
    },
    [builderHandler, elementId, save]
  );

  const handleChangeBinding = useCallback(
    (bindings: Element['definition']['bindings']) => {
      edit('bindings', bindings, true);
      save();
    },
    [edit, save]
  );

  const handleChangeInteractions = useCallback(
    (interactions: Element['definition']['interactions']) => {
      edit('interactions', interactions, true);
      // A form left to the browser is sent by it and its flow never starts: choosing `On form submit` hands it over.
      if (element?.definition.type === 'form' && Object.values(interactions ?? {}).some(isSubmitTrigger)) {
        edit('managedByInteractions', true);
      }

      save();
    },
    [edit, element?.definition.type, save]
  );

  if (!element || !definition) {
    return <NothingSelected />;
  }

  // A role that may not change the design: the element's content alone — editable, or shown to a viewer.
  if (!may('spaceUpdate')) {
    return (
      <div className="mt-3 flex min-w-0 grow flex-col gap-2">
        <BuilderBreadcrumb limit={4} />
        <div className="flex grow basis-0 flex-col overflow-y-auto">
          <ElementContentSettings
            key={elementSelected}
            type={element.definition.type}
            registered={registered}
            attributes={attributes}
            readOnly={!may('spaceContent')}
            underReview={holding !== undefined}
            onChange={edit}
          />
        </div>
      </div>
    );
  }

  const {
    definition: { type, bindings, interactions }
  } = element;

  return (
    <div className={clsx('mt-3 flex min-w-0 grow flex-col gap-2', { [`element-${type}`]: type })}>
      <BuilderBreadcrumb limit={4} />
      <ElementIssues elementId={element.id} />
      <div className="px-3">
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
            styleSelectors={definition.styleSelectors}
            styleSelectorsAvailables={styleSelectorsAvailables}
            onChange={setSelector}
          />
        )}
        {selected === 'settings' && (
          <div className="flex flex-col gap-2 px-3 pb-3">
            <ElementDefinitionSettings
              key={elementSelected}
              definition={definition}
              id={element.id}
              getNameConflict={getNameConflict}
              onUpdate={edit}
              onRename={handleRename}
            />
            <ElementSettings
              attributes={attributes}
              id={elementSelected}
              type={type}
              runtime={definition.runtime}
              bindings={bindings?.attributes}
              handleChange={edit}
            />
            <ElementPageSettings
              key={`page-${element.id}`}
              definition={definition}
              canHoldItems={Array.isArray(declared?.items)}
              declaredLoadStrategy={declared?.loadStrategy}
              flagNames={flagNames}
              onUpdate={edit}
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
            motion={definition.motion}
            canHoldItems={Array.isArray(declared?.items)}
            isPage={type === 'page'}
            onUpdate={edit}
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
