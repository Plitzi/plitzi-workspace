import Button from '@plitzi/plitzi-ui/Button';
import Form, { useFieldArray, useForm } from '@plitzi/plitzi-ui/Form';
import { useCallback } from 'react';
import { z } from 'zod';

import { isFlagName } from '@plitzi/sdk-shared/flags';
import Notice from '@pmodules/App/components/Notice';

import FlagRule from './FlagRule';
import { EMPTY_WHEN, isRuleGroup } from './ruleGroup';

import type { Field, RuleGroup } from '@plitzi/plitzi-ui/QueryBuilder';
import type { SchemaFlag } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

const flagFormSchema = z.object({
  name: z.string().refine(isFlagName, {
    message: 'Start with a letter or _, then only letters, numbers and _. Use it as {{ flags.<name> }}'
  }),
  description: z.string().max(300),
  value: z.boolean(),
  rolloutOn: z.boolean(),
  rolloutPercent: z.coerce.number().int('A whole number').min(0, 'From 0 to 100').max(100, 'From 0 to 100'),
  rolloutValue: z.boolean(),
  rules: z.array(
    z.object({
      value: z.boolean(),
      when: z.custom<RuleGroup>(isRuleGroup, { message: 'Add at least one condition to each rule' })
    })
  )
});

type FlagFormValues = z.infer<typeof flagFormSchema>;

export type FlagFormProps = {
  name?: string;
  flag?: SchemaFlag;
  isNewRecord?: boolean;
  /** The names already declared, so a new flag cannot take one. */
  takenNames?: string[];
  fields: Record<string, Field>;
  onSubmit: (name: string, flag: SchemaFlag) => void;
  onClose: (e?: MouseEvent) => void;
};

const FlagForm = ({
  name = '',
  flag = { value: false, rules: [] },
  isNewRecord = false,
  takenNames = [],
  fields,
  onSubmit,
  onClose
}: FlagFormProps) => {
  const form = useForm({
    defaultValues: {
      name,
      description: flag.description ?? '',
      value: flag.value,
      rolloutOn: flag.rollout !== undefined,
      rolloutPercent: flag.rollout?.percent ?? 10,
      rolloutValue: flag.rollout?.value ?? !flag.value,
      rules: flag.rules
    },
    config: {
      schema: flagFormSchema.refine(values => !isNewRecord || !takenNames.includes(values.name), {
        message: 'A flag with this name already exists',
        path: ['name']
      })
    }
  });
  const { fields: rules, append, remove, move } = useFieldArray({ control: form.formMethods.control, name: 'rules' });

  const rolloutOn = form.formMethods.watch('rolloutOn');

  const handleSubmit = useCallback(
    ({
      name: flagName,
      description,
      value,
      rules: flagRules,
      rolloutOn: rolls,
      rolloutPercent,
      rolloutValue
    }: FlagFormValues) =>
      onSubmit(flagName, {
        ...(description ? { description } : {}),
        value,
        rules: flagRules,
        ...(rolls ? { rollout: { percent: rolloutPercent, value: rolloutValue } } : {})
      }),
    [onSubmit]
  );

  const handleAddRule = useCallback(() => append({ value: true, when: EMPTY_WHEN }), [append]);

  const handleMove = useCallback(
    (from: number, to: number) => {
      if (to >= 0 && to < rules.length) {
        move(from, to);
      }
    },
    [move, rules.length]
  );

  return (
    <Form form={form} onSubmit={handleSubmit} className="border-ui-line-strong gap-4 rounded border p-2">
      <Form.Body gap={2}>
        <Form.Input name="name" label="Name" size="xs" disabled={!isNewRecord} />
        <Form.Input name="description" label="Description" placeholder="What it turns on" size="xs" />
        <Form.Switch name="value" label="On when no rule matches" size="xs" />
        {rules.length > 0 && (
          <Notice tone="info">Rules are checked from top to bottom. The first one that matches applies</Notice>
        )}
        {rules.map((rule, index) => (
          <FlagRule
            key={rule.id}
            index={index}
            last={index === rules.length - 1}
            fields={fields}
            onRemove={remove}
            onMove={handleMove}
          />
        ))}
        <Button size="xs" onClick={handleAddRule}>
          + Rule
        </Button>
        <Form.Switch name="rolloutOn" label="Gradual rollout when no rule matches" size="xs" />
        {rolloutOn && (
          <div className="border-ui-line-strong flex min-w-0 flex-col gap-2 rounded-sm border p-2">
            <Form.Input name="rolloutPercent" type="number" label="Visitors (%)" min={0} max={100} size="xs" />
            <Form.Switch name="rolloutValue" label="Turns the flag on for them" size="xs" />
            <Notice tone="info">
              Visitors who already have it keep it when you raise the percentage. Everyone else gets the flag’s own
              value.
            </Notice>
          </div>
        )}
      </Form.Body>
      <Form.Footer justify="end">
        <Button onClick={onClose} size="xs">
          Cancel
        </Button>
        <Button type="submit" size="xs">
          {isNewRecord ? 'Add' : 'Update'}
        </Button>
      </Form.Footer>
    </Form>
  );
};

export default FlagForm;
