import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Select from '@plitzi/plitzi-ui/Select';
import { use, useCallback, useState } from 'react';

import { ComponentContext } from '@plitzi/sdk-shared/elements';
import { PluginsContext } from '@plitzi/sdk-shared/plugins/react';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import PanelSearch from '@pmodules/App/components/PanelSearch';
import Components from '@pmodules/Components';
import { LockNotice } from '@pmodules/DesignSystem';

import ElementCategory from './ElementCategory';
import { ALL_ELEMENTS, categoryLabel, COMPONENTS, definitionsByCategory, HOW_TO_ADD } from './ElementHelper';

/**
 * What can be dropped on a page: all of it, each category under its name, or the one chosen in a menu — a row of any
 * height for the categories plugins add would take the panel from what it is for. The space's components are one more.
 * A search looks through all of them.
 */
const Elements = () => {
  const { componentDefinitions } = use(ComponentContext);
  // Read for its re-render only: the registry is a ref and says nothing when a plugin is installed or removed, and
  // the plugins are the state that moves with it — so an uninstalled plugin's elements leave the open catalog.
  use(PluginsContext);
  const [components = {}] = useBuilderStore('schema.components');
  const [filter, setFilter] = useState('');
  const [chosen, setChosen] = useStorage<string>('builder-state.elements.category', ALL_ELEMENTS);

  const handleChange = useCallback((value: string) => setFilter(value), []);
  const handleCategory = useCallback((value: string) => setChosen(value), [setChosen]);

  const all = definitionsByCategory(componentDefinitions.current, '');
  const searching = filter.trim() !== '';
  // A category a plugin took away with it is not left chosen: everything there is takes its place.
  const category = chosen === COMPONENTS || all.some(([id]) => id === chosen) ? chosen : ALL_ELEMENTS;
  const everything = searching || category === ALL_ELEMENTS;
  const shown = searching
    ? definitionsByCategory(componentDefinitions.current, filter)
    : all.filter(([id]) => everything || id === category);
  const total = all.reduce((sum, [, list]) => sum + list.length, 0);
  const withComponents = everything || category === COMPONENTS;

  return (
    <div className="flex grow basis-0 flex-col overflow-hidden">
      <div className="border-ui-line flex shrink-0 flex-col gap-2 border-b p-3">
        <PanelSearch placeholder="Search elements" value={filter} onChange={handleChange} />
        {!searching && (
          <Select size="xs" aria-label="Category" value={category} onChange={handleCategory}>
            <option value={ALL_ELEMENTS}>All elements · {total}</option>
            {all.map(([id, list]) => (
              <option key={id} value={id}>
                {categoryLabel(id)} · {list.length}
              </option>
            ))}
            <option value={COMPONENTS}>Components · {Object.keys(components).length}</option>
          </Select>
        )}
        <p className="text-ui-fg-subtle text-[11px]">{HOW_TO_ADD}.</p>
      </div>
      <div className="flex min-h-0 grow basis-0 flex-col gap-3 overflow-y-auto p-3">
        {shown.map(([id, list]) => (
          <ElementCategory key={id} components={list} category={id} titled={everything} />
        ))}
        {searching && shown.length === 0 && (
          <p className="text-ui-fg-subtle px-1 text-xs">No element is called “{filter.trim()}”.</p>
        )}
        {!searching && category === COMPONENTS && <LockNotice what="components" />}
        {withComponents && <Components filter={filter} />}
      </div>
    </div>
  );
};

export default Elements;
