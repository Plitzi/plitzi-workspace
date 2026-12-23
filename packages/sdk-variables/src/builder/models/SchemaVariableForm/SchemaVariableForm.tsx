import Alert from '@plitzi/plitzi-ui/Alert';
import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm, useFormWatch, useFieldArray } from '@plitzi/plitzi-ui/Form';
import { useCallback } from 'react';
import { z } from 'zod';

import { isSchemaVariableType, SCHEMA_VARIABLE_TYPES, schemaVariableValueKind } from '@plitzi/sdk-shared';

import VariableSubValue from './VariableSubValue';
import VariableValue from './VariableValue';
import useFormEscape from '../../hooks/useFormEscape';

import type { Environment, QueryParams, RouteParams, SchemaVariable } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

const newNameSchema = z
  .string()
  .min(4)
  .regex(/^(?:\w+\s+|)([a-zA-Z_][a-zA-Z0-9_]+)$/i, { message: 'Name only can be letters, numbers and _ -' });

const variableSchema = (name: z.ZodType<string>) =>
  z
    .object({
      name,
      category: z.string(), // .min(4),
      type: z.enum(SCHEMA_VARIABLE_TYPES),
      // As the field holds it: a number's as its text, a switch's as its state — made the type's own at submit.
      value: z.union([z.string(), z.number(), z.boolean()]),
      subValues: z.array(z.record(z.string(), z.any())).optional()
    })
    .superRefine(({ type, value }, ctx) => {
      if (schemaVariableValueKind(type) === 'number' && !isNumberText(value)) {
        ctx.addIssue({ code: 'custom', path: ['value'], message: 'A number' });
      }
    });

export const schemaVariableFormSchema = variableSchema(newNameSchema);

/** One the space holds already: its name is not the form's to refuse, in a field that cannot be written in. */
const keptVariableFormSchema = variableSchema(z.string());

/** What a number's field holds that is a number: `5`, `-2.5` — never empty, never `5px`. */
const isNumberText = (value: unknown): boolean =>
  typeof value === 'number'
    ? Number.isFinite(value)
    : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value));

/**
 * A value as its variable's type holds it — a number, a switch's state, or text — whatever the field or the store gave:
 * the form edited a number as its text and saved "5", a switch's state as text too, and the space read them as text.
 */
export const asVariableValue = (type: SchemaVariable['type'], value: unknown): SchemaVariable['value'] => {
  const kind = schemaVariableValueKind(type);
  if (kind === 'number') {
    return Number(value);
  }

  if (kind === 'boolean') {
    return value === true || value === 'true';
  }

  return textOf(value);
};

/** A stored scalar as text; anything else — which no variable holds — as nothing. */
const textOf = (value: unknown): string =>
  typeof value === 'string' ? value : typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';

/** A value as its field edits it: a switch's state as a boolean, anything else as its text. */
const asFieldValue = (type: SchemaVariable['type'], value: unknown): string | boolean =>
  schemaVariableValueKind(type) === 'boolean' ? value === true || value === 'true' : textOf(value);

export type SchemaVariableFormProps = {
  name?: SchemaVariable['name'];
  category?: SchemaVariable['category'];
  value?: SchemaVariable['value'];
  type?: SchemaVariable['type'];
  subValues?: SchemaVariable['subValues'];
  whenData?: {
    routeParams: RouteParams;
    queryParams: QueryParams;
    hostname?: string;
    environment: Environment;
  };
  isNewRecord?: boolean;
  onClose?: (e?: MouseEvent) => void;
  onSubmit?: (values: SchemaVariable) => void;
};

const SchemaVariableForm = ({
  name = 'variable',
  category = '',
  value = '',
  type = 'text',
  subValues,
  whenData,
  isNewRecord = false,
  onSubmit,
  onClose
}: SchemaVariableFormProps) => {
  const form = useForm({
    defaultValues: {
      name,
      value: asFieldValue(type, value),
      category,
      type,
      subValues: subValues?.map(each => ({ ...each, value: asFieldValue(type, each.value) }))
    },
    config: { schema: isNewRecord ? schemaVariableFormSchema : keptVariableFormSchema }
  });

  const { fields, append, remove, move } = useFieldArray({
    control: form.formMethods.control,
    name: 'subValues',
    rules: { minLength: 0 }
  });
  const watchType = useFormWatch(form.formMethods, 'type');
  const watchSubValues = useFormWatch(form.formMethods, 'subValues');

  // Saved as its type holds it: 5, not "5"; true, not "true" — its sub-values too.
  const handleSubmitInternal = useCallback(
    (values: z.infer<typeof schemaVariableFormSchema>) => {
      const subValuesSaved = (values.subValues ?? []).map(each => ({
        when: each.when as SchemaVariable['subValues'][number]['when'],
        value: asVariableValue(values.type, each.value)
      }));
      // The union is narrowed by `type`, which a literal built from the form's parts cannot tell the compiler.
      onSubmit?.({
        name: values.name,
        category: values.category,
        type: values.type,
        value: asVariableValue(values.type, values.value),
        subValues: subValuesSaved
      } as SchemaVariable);
    },
    [onSubmit]
  );

  const handleKeyDown = useFormEscape(onClose);

  const hasSubValues = watchSubValues && watchSubValues.length > 0;

  const handleClickFieldAppend = useCallback(
    () =>
      append({
        value: schemaVariableValueKind(form.formMethods.getValues('type')) === 'boolean' ? false : '',
        when: undefined
      }),
    [append, form.formMethods]
  );

  const handleClickFieldUp = useCallback(
    (index: number) => () => {
      if (index > 0) {
        move(index, index - 1);
      }
    },
    [move]
  );

  const handleClickFieldDown = useCallback(
    (index: number) => () => {
      if (index < fields.length - 1) {
        move(index, index + 1);
      }
    },
    [fields, move]
  );

  const handleClickFieldRemove = useCallback((index: number) => () => remove(index), [remove]);

  // Another type, another kind of value: it starts empty, a switch's off.
  const handleChangeType = useCallback(
    (next: string) => {
      form.formMethods.setValue(
        'value',
        isSchemaVariableType(next) && schemaVariableValueKind(next) === 'boolean' ? false : ''
      );
    },
    [form]
  );

  return (
    <div className="contents" onKeyDown={handleKeyDown}>
      <Form
        form={form}
        onSubmit={handleSubmitInternal}
        className="border-ui-line-strong bg-ui-raised gap-4 rounded border p-2"
      >
        <Form.Body gap={2}>
          <div className="flex gap-4">
            <Form.Input name="name" label="Name" size="xs" disabled={!isNewRecord} className="w-full grow basis-0" />
            <Form.Select name="type" label="Type" size="xs" onChange={handleChangeType} className="w-full grow basis-0">
              <option value="text">Text</option>
              <option value="number">Number</option>
              <option value="email">Email</option>
              <option value="password">Password</option>
              <option value="select">Select</option>
              <option value="select2">Select2</option>
              <option value="checkbox">Checkbox</option>
              <option value="switch">Switch</option>
              <option value="textarea">Text Area</option>
              <option value="color">Color</option>
            </Form.Select>
          </div>
          <Form.Input name="category" label="Category" size="xs" className="w-full grow basis-0" />
          <VariableValue valueType={watchType} hasSubValues={hasSubValues} name="value" />
          {hasSubValues && (
            <Alert intent="info" size="xs">
              Based on the logic the variable will take one of these values from top to down
            </Alert>
          )}
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-2">
              {fields.map((field, index) => (
                <div key={field.id} className="flex gap-2">
                  <VariableSubValue
                    whenData={whenData}
                    valueType={watchType}
                    index={index}
                    indexLimit={fields.length - 1}
                    onClickRemove={handleClickFieldRemove(index)}
                    onClickUp={handleClickFieldUp(index)}
                    onClickDown={handleClickFieldDown(index)}
                  />
                </div>
              ))}
            </div>
            <Button size="xs" intent="secondary" onClick={handleClickFieldAppend}>
              <Button.Icon icon="fa-solid fa-plus" />
              Conditional value
            </Button>
          </div>
        </Form.Body>
        <Form.Footer justify="end">
          <Button onClick={onClose} size="xs" intent="secondary">
            Cancel
          </Button>
          <Button type="submit" size="xs">
            {isNewRecord ? 'Add' : 'Save'}
          </Button>
        </Form.Footer>
      </Form>
    </div>
  );
};

export default SchemaVariableForm;
