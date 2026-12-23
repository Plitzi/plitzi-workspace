import Button from '@plitzi/plitzi-ui/Button';
import Form, { useFieldArray, useForm } from '@plitzi/plitzi-ui/Form';
import { useCallback } from 'react';
import { z } from 'zod';

import { flagNameFrom } from '@plitzi/sdk-shared/flags';
import Notice from '@pmodules/App/components/Notice';

import FlagRule from './FlagRule';
import { EMPTY_WHEN, isRuleGroup } from './ruleGroup';

import type { Field, RuleGroup } from '@plitzi/plitzi-ui/QueryBuilder';
import type { SchemaFlag } from '@plitzi/sdk-shared';
import type { MouseEvent } from 'react';

const flagFormSchema = z.object({
  name: z
    .string()
    .refine(name => flagNameFrom(name) !== '', { message: 'Name it with letters or numbers, starting with a letter' }),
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
      schema: flagFormSchema.refine(values => !isNewRecord || !takenNames.includes(flagNameFrom(values.name)), {
        message: 'A flag with this name already exists',
        path: ['name']
      })
    }
  });
  const { fields: rules, append, remove, move } = useFieldArray({ control: form.formMethods.control, name: 'rules' });

  const rolloutOn = form.formMethods.watch('rolloutOn');
  const typedName = form.formMethods.watch('name');
  const writtenName = flagNameFrom(typedName);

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
      onSubmit(isNewRecord ? flagNameFrom(flagName) : flagName, {
        ...(description ? { description } : {}),
        value,
        rules: flagRules,
        ...(rolls ? { rollout: { percent: rolloutPercent, value: rolloutValue } } : {})
      }),
    [isNewRecord, onSubmit]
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
        <Form.Input name="name" label="Name" placeholder="New checkout" size="xs" disabled={!isNewRecord} />
        {isNewRecord && writtenName !== '' && writtenName !== typedName && (
          <span className="text-ui-fg-subtle -mt-1 text-xs">
            It will be written <b className="text-ui-fg font-mono">{writtenName}</b>.
          </span>
        )}
        <Form.Input name="description" label="Description" placeholder="What it turns on" size="xs" />
        <Form.Switch name="value" label={rules.length > 0 ? 'On for everyone else' : 'On for everyone'} size="xs" />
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
        <Form.Switch name="rolloutOn" label="Different for a percentage of visitors" size="xs" />
        {rolloutOn && (
          <div className="border-ui-line-strong flex min-w-0 flex-col gap-2 rounded-sm border p-2">
            <Form.Input name="rolloutPercent" type="number" label="Visitors (%)" min={0} max={100} size="xs" />
            <Form.Switch name="rolloutValue" label="On for them" size="xs" />
            <Notice tone="info">
              Visitors who already have it keep it when you raise the percentage. Everyone else gets the flag’s own
              value.
            </Notice>
          </div>
        )}
        <Button size="xs" intent="secondary" iconPlacement="before" onClick={handleAddRule}>
          <Button.Icon icon="fa-solid fa-plus" />
          Add a rule
        </Button>
      </Form.Body>
      <Form.Footer justify="end">
        <Button onClick={onClose} size="xs" intent="secondary">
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
