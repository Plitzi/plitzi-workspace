import Form from '@plitzi/plitzi-ui/Form';

import VariableSubValueActions from './VariableSubValueActions';

import type { SchemaVariable } from '@plitzi/sdk-shared';

export type VariableValueProps = {
  valueType?: SchemaVariable['type'];
  hasSubValues?: boolean;
  name?: string;
  index?: number;
  indexLimit?: number;
  isSubValue?: boolean;
  onClickRemove?: () => void;
  onClickUp?: () => void;
  onClickDown?: () => void;
};

const VariableValue = ({
  valueType = 'text',
  hasSubValues = false,
  name = 'value',
  index,
  indexLimit,
  isSubValue = false,
  onClickRemove,
  onClickUp,
  onClickDown
}: VariableValueProps) => {
  const label = hasSubValues ? 'Fallback Value' : 'Value';
  const field = { name, label, placeholder: label, size: 'xs' } as const;
  // A text field takes the row; a switch or a checkbox keeps its own size — given the row's width, its track was drawn
  // 0 px wide, under its label.
  const wide = { ...field, className: 'w-full min-w-0' } as const;

  return (
    <div className="flex items-end gap-2">
      {(valueType === 'text' || valueType === 'email' || valueType === 'password' || valueType === 'number') && (
        <Form.Input type={valueType} {...wide} />
      )}
      {valueType === 'select' && <Form.Select {...wide} />}
      {valueType === 'select2' && <Form.Select2 {...wide} />}
      {valueType === 'textarea' && <Form.TextArea {...wide} />}
      {valueType === 'switch' && <Form.Switch {...field} />}
      {valueType === 'checkbox' && <Form.Checkbox {...field} />}
      {valueType === 'color' && <Form.Color {...wide} />}
      {isSubValue && (
        <VariableSubValueActions
          index={index}
          indexLimit={indexLimit}
          onClickRemove={onClickRemove}
          onClickUp={onClickUp}
          onClickDown={onClickDown}
        />
      )}
    </div>
  );
};

export default VariableValue;
