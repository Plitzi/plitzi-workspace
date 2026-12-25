import { useCallback, useState } from 'react';

import { omit } from '@plitzi/sdk-shared/helpers';

import VariableActions from '../VariableActions';
import VariableDetails from './VariableDetails';
import VariableValue from './VariableValue';
import SchemaVariableForm from '../../models/SchemaVariableForm';

import type { Environment, QueryParams, RouteParams, SchemaVariable as TSchemaVariable } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

export type SchemaVariableProps = {
  name?: string;
  category?: string;
  value?: string;
  type?: TSchemaVariable['type'];
  subValues?: TSchemaVariable['subValues'];
  whenData?: {
    routeParams: RouteParams;
    queryParams: QueryParams;
    hostname?: string;
    environment: Environment;
  };
  onChange?: (name: string, value: Omit<TSchemaVariable, 'name'>) => void;
  onRemove: (name: string) => void;
};

const SchemaVariable = ({
  name = 'variable',
  value = '',
  type = 'text',
  category = '',
  subValues,
  whenData,
  onChange,
  onRemove
}: SchemaVariableProps) => {
  const [editMode, setEditMode] = useState(false);
  const [selected, setSelected] = useState(false);

  const handleClickRemove = useCallback(
    (e: MouseEvent) => {
      e.stopPropagation();
      onRemove(name);
    },
    [onRemove, name]
  );

  const handleClickUpdate = useCallback((e: MouseEvent) => {
    e.stopPropagation();
    setEditMode(true);
  }, []);

  const handleClickCancel = useCallback(() => setEditMode(false), [setEditMode]);

  const handleClickSubmit = useCallback(
    (values: TSchemaVariable) => {
      onChange?.(name, omit(values, ['name']));
      setEditMode(false);
    },
    [onChange, name, setEditMode]
  );

  const handleClick = useCallback(() => setSelected(state => !state), []);

  if (editMode) {
    return (
      <div className="border-ui-line-strong rounded-sm border p-2">
        <SchemaVariableForm
          name={name}
          category={category}
          type={type}
          value={value}
          subValues={subValues}
          whenData={whenData}
          onSubmit={handleClickSubmit}
          onClose={handleClickCancel}
        />
      </div>
    );
  }

  return (
    <div className="group border-ui-line-strong bg-ui-raised text-ui-fg flex flex-col gap-1 rounded-sm border px-2 py-1 text-xs">
      <div className="flex w-full items-center gap-2">
        <button
          type="button"
          aria-expanded={selected}
          className="flex w-full cursor-pointer items-center overflow-hidden text-left"
          onClick={handleClick}
        >
          {subValues && subValues.length > 0 && <i className="fa-solid fa-code-merge px-1" title="Has Variations" />}
          <div className="flex min-w-0 grow basis-0 justify-between gap-2">
            <div className="truncate font-medium" title={name}>
              {name}
            </div>
            <VariableValue className="truncate" type={type} value={value} />
          </div>
        </button>
        <VariableActions name={name} selected={selected} onUpdate={handleClickUpdate} onRemove={handleClickRemove} />
      </div>
      {selected && <VariableDetails name={name} type={type} subValues={subValues} />}
    </div>
  );
};

export default SchemaVariable;
