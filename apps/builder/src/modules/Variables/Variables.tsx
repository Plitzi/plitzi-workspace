import useStorage from '@plitzi/plitzi-ui/hooks/useStorage';
import Modal, { useModal } from '@plitzi/plitzi-ui/Modal';
import { useToast } from '@plitzi/plitzi-ui/Toast';
import { use, useCallback, useMemo, useState } from 'react';

import { BuilderContext } from '@plitzi/sdk-shared/builder/contexts';
import { useBuilderStore } from '@plitzi/sdk-shared/store';
import { checkTenantsContract } from '@plitzi/sdk-shared/tenants';
import { confirmFooter } from '@plitzi/sdk-style/builder';
import { SchemaVariables, StyleVariables } from '@plitzi/sdk-variables/builder';
import EmptyState from '@pmodules/App/components/EmptyState';
import FilterChips from '@pmodules/App/components/FilterChips';
import PanelSearch from '@pmodules/App/components/PanelSearch';
import PanelToolbar from '@pmodules/App/components/PanelToolbar';
import { NotOnBranch } from '@pmodules/Branches';
import useBuilderNetwork from '@pmodules/Network/hooks/useBuilderNetwork';
import BrandFields from '@pmodules/Tenants/components/BrandFields';

import UrlParams from './components/UrlParams';

import type {
  SchemaVariable,
  StyleVariableCategory,
  StyleVariables as StyleVariablesOfSpace,
  StyleVariableValue
} from '@plitzi/sdk-shared';

/**
 * The kinds of variables, each a chip — the panel's own tabs are above them (variables, feature flags), and a second row
 * of the same would say both are one choice: the space's own, the style's tokens, what each tenant it serves sets for its
 * own pages — only where it serves tenants — and the address the page reads.
 */
const VARIABLES_TABS = [
  { value: 'space', label: 'Space' },
  { value: 'style', label: 'Style' },
  { value: 'tenant', label: 'Tenant' },
  { value: 'url', label: 'URL' }
] as const;

type VariablesTab = (typeof VARIABLES_TABS)[number]['value'];

const WITHOUT_TENANTS = VARIABLES_TABS.filter(each => each.value !== 'tenant');

const isVariablesTab = (value: string): value is VariablesTab => VARIABLES_TABS.some(each => each.value === value);

const Variables = () => {
  const { showDialog } = useModal();
  // The tab last open, open again — as every panel's sections are.
  const [storedTab, setTab] = useStorage<string>('builder-state.variables.tab', '');
  const [adding, setAdding] = useState(false);
  const { addToast } = useToast();
  const {
    place: { environment }
  } = useBuilderNetwork();
  const { builderHandler } = use(BuilderContext);
  const [filter, setFilter] = useState('');
  const [[schemaVariables, styleVariables, routeParams = {}, queryParams = {}, hostname = '', tenants]] =
    useBuilderStore([
      'schema.variables',
      'style.variables',
      'navigation.routeParams',
      'navigation.queryParams',
      'navigation.hostname',
      'schema.settings.tenants'
    ]);
  const contract = useMemo(() => {
    const checked = tenants === undefined ? undefined : checkTenantsContract(tenants);

    return checked?.ok ? checked.contract : undefined;
  }, [tenants]);
  const whenData = useMemo(
    // A branch is a draft of its own: its pages read the environment the draft does.
    () => ({
      routeParams,
      queryParams,
      hostname,
      environment
    }),
    [routeParams, queryParams, hostname, environment]
  );

  const variablesFiltered = useMemo(
    () =>
      ((schemaVariables as SchemaVariable[] | undefined) ?? []).filter(variable =>
        variable.name.toLowerCase().includes(filter.toLowerCase())
      ),
    [schemaVariables, filter]
  );

  // Each category's variables whose name the search finds; a category with none is left out.
  const styleVariablesFiltered = useMemo((): Partial<StyleVariablesOfSpace> => {
    const found = <T,>(group: Readonly<Record<string, T>> | undefined): Record<string, T> | undefined => {
      const kept = Object.entries(group ?? {}).filter(([name]) => name.toLowerCase().includes(filter.toLowerCase()));

      return kept.length > 0 ? Object.fromEntries(kept) : undefined;
    };
    const color = found(styleVariables.color);
    const spacing = found(styleVariables.spacing);
    const shadow = found(styleVariables.shadow);
    const custom = found(styleVariables.custom);

    return {
      ...(color ? { color } : {}),
      ...(spacing ? { spacing } : {}),
      ...(shadow ? { shadow } : {}),
      ...(custom ? { custom } : {})
    };
  }, [styleVariables, filter]);

  // Schema Variables

  const handleAddSchemaVariable = useCallback(
    (variable: SchemaVariable) => {
      if (!schemaVariables.find(variableItem => variableItem.name === variable.name)) {
        builderHandler('schemaAddVariable', variable);
      } else {
        addToast(
          <span>
            A variable named <b>{variable.name}</b> already exists
          </span>,
          { appeareance: 'warning', autoDismiss: true, placement: 'top-right' }
        );
      }
    },
    [addToast, builderHandler, schemaVariables]
  );

  const handleUpdateSchemaVariable = useCallback(
    (variable: SchemaVariable) => builderHandler('schemaUpdateVariable', variable),
    [builderHandler]
  );

  const handleRemoveSchemaVariable = useCallback(
    async (name: string) => {
      const response = await showDialog(
        <Modal.Header>
          <h4>Remove space variable</h4>
        </Modal.Header>,
        <Modal.Body>
          <h4>Remove this variable?</h4>
        </Modal.Body>,
        confirmFooter('Remove', name),
        { size: 'sm' }
      );

      if (response) {
        builderHandler('schemaRemoveVariable', name);
      }
    },
    [builderHandler, showDialog]
  );

  // Style Variables

  const handleAddStyleVariable = useCallback(
    (variable: { name: string; category: StyleVariableCategory; value: StyleVariableValue }) => {
      const { name, category, value } = variable;
      if (!styleVariables[category]?.[name]) {
        builderHandler('styleAddVariable', category, name, value);
      } else {
        addToast(
          <span>
            A variable named <b>{name}</b> already exists
          </span>,
          { appeareance: 'warning', autoDismiss: true, placement: 'top-right' }
        );
      }
    },
    [addToast, builderHandler, styleVariables]
  );

  const handleUpdateStyleVariable = useCallback(
    (variable: { name: string; category: StyleVariableCategory; value: StyleVariableValue }) =>
      builderHandler('styleUpdateVariable', variable.category, variable.name, variable.value),
    [builderHandler]
  );

  const handleRemoveStyleVariable = useCallback(
    async (category: StyleVariableCategory, name: string) => {
      const response = await showDialog(
        <Modal.Header>
          <h4>Remove style variable</h4>
        </Modal.Header>,
        <Modal.Body>
          <h4>Remove this variable?</h4>
        </Modal.Body>,
        confirmFooter('Remove', name),
        { size: 'sm' }
      );

      if (response) {
        builderHandler('styleRemoveVariable', category, name);
      }
    },
    [builderHandler, showDialog]
  );

  // Until one is chosen, the one with something in it: a site from a template has its colours, and no variable of its own.
  const firstTab = schemaVariables.length > 0 || Object.keys(styleVariables).length === 0 ? 'space' : 'style';
  const tab: VariablesTab =
    isVariablesTab(storedTab) && (storedTab !== 'tenant' || contract !== undefined) ? storedTab : firstTab;
  const handleTab = useCallback(
    (next: VariablesTab) => {
      setTab(next);
      setAdding(false);
    },
    [setTab]
  );
  const handleAdd = useCallback(() => setAdding(true), []);
  const handleAddingEnd = useCallback(() => setAdding(false), []);

  return (
    <div className="flex h-full w-full flex-col gap-2 px-3 pt-2 pb-3">
      <PanelToolbar action={tab === 'url' || adding ? undefined : { label: 'New variable', onClick: handleAdd }}>
        <PanelSearch placeholder="Search variables" value={filter} onChange={setFilter} />
      </PanelToolbar>
      <FilterChips<VariablesTab>
        label="Kind of variable"
        options={contract ? VARIABLES_TABS : WITHOUT_TENANTS}
        value={tab}
        onChange={handleTab}
      />
      <div className="flex min-h-0 grow basis-0 flex-col">
        {tab === 'space' && (
          <SchemaVariables
            className="min-h-0 grow basis-0"
            variables={variablesFiltered}
            whenData={whenData}
            adding={adding}
            empty={
              <EmptyState
                size="panel"
                icon="fa-solid fa-sliders"
                title={filter ? 'No matching space variables' : 'No space variables yet'}
                description="A value used across the space, such as a name, a price or a switch, that you change in one place."
              />
            }
            onAddingEnd={handleAddingEnd}
            onAdd={handleAddSchemaVariable}
            onUpdate={handleUpdateSchemaVariable}
            onRemove={handleRemoveSchemaVariable}
          />
        )}
        {tab === 'style' && (
          <StyleVariables
            className="min-h-0 grow basis-0"
            variables={styleVariablesFiltered}
            adding={adding}
            empty={
              <EmptyState
                size="panel"
                icon="fa-solid fa-palette"
                title={filter ? 'No matching style variables' : 'No style variables yet'}
                description="A colour, a spacing or a shadow that any style can use, with values for light and dark."
              />
            }
            onAddingEnd={handleAddingEnd}
            onAdd={handleAddStyleVariable}
            onUpdate={handleUpdateStyleVariable}
            onRemove={handleRemoveStyleVariable}
          />
        )}
        {tab === 'tenant' && contract && (
          <NotOnBranch what="Tenant fields">
            <BrandFields contract={contract} filter={filter} adding={adding} onAddingEnd={handleAddingEnd} />
          </NotOnBranch>
        )}
        {/* Beside the variables on purpose: the URL is what most `when` rules switch on, so the inputs and what
            they decide are read in one place. */}
        {tab === 'url' && <UrlParams className="min-h-0 grow basis-0" />}
      </div>
    </div>
  );
};

export default Variables;
