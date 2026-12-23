import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm, useFormWatch } from '@plitzi/plitzi-ui/Form';
import Switch from '@plitzi/plitzi-ui/Switch';
import { useCallback, useState } from 'react';
import { z } from 'zod';

import { isStyleVariableCategory, StyleVariableCategory } from '@plitzi/sdk-shared';
import { STYLE_VARIABLE_NAME } from '@plitzi/sdk-shared/style';

import useFormEscape from '../../hooks/useFormEscape';

import type { StyleThemeValue, StyleVariableValue } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

const nameSchema = z.string().regex(STYLE_VARIABLE_NAME, 'Letters, digits, - and _, without the --');

/** A spacing value a rule can use: 0, auto, a length, or a CSS function of them. */
const isSpacing = (value: string): boolean =>
  value === '0' ||
  value === 'auto' ||
  /^-?\d*\.?\d+(px|rem|em|%|vh|vw|vmin|vmax|dvh|svh|lvh|ch|ex|cm|mm|in|pt|pc)$/i.test(value) ||
  /^(calc|min|max|clamp)\(.+\)$/i.test(value);

/** A value per scheme as a person says it: the light one, and the dark one where it differs. */
const themed = (side: z.ZodType<string>) => z.object({ light: side, dark: z.union([z.literal(''), side]).optional() });

const spacing = z.string().trim().refine(isSpacing, 'Invalid CSS value');
const anyText = z.string().min(1);

/**
 * A colour is always an object of its schemes. Spacing, shadow and custom are one value, or one per scheme — a shadow
 * deeper in the dark, a block shown in one scheme only — as the space keeps them: the form opens each as it is stored.
 */
const variableSchema = (name: z.ZodType<string>) =>
  z.discriminatedUnion('category', [
    z.object({ name, category: z.literal(StyleVariableCategory.COLOR), value: themed(anyText) }),
    z.object({ name, category: z.literal(StyleVariableCategory.SHADOW), value: z.union([anyText, themed(anyText)]) }),
    z.object({ name, category: z.literal(StyleVariableCategory.SPACING), value: z.union([spacing, themed(spacing)]) }),
    z.object({ name, category: z.literal(StyleVariableCategory.CUSTOM), value: z.union([anyText, themed(anyText)]) })
  ]);

export const styleVariableFormSchema = variableSchema(nameSchema);

/** One the space holds already: its name is not the form's to refuse, in a field that cannot be written in. */
const keptVariableFormSchema = variableSchema(z.string());

type FormValues = z.infer<typeof styleVariableFormSchema>;
type ThemedField = { light: string; dark: string };

/**
 * A stored value as the form edits it. The store may hold a `default` as well, which a scheme's own value hides wherever
 * that scheme is on — always, for a browser reports one or the other: asked for beside them, it was the first field and
 * the one that changed nothing. So it is what each side is while it has none of its own.
 */
const themesOf = (value: StyleVariableValue | undefined): ThemedField => {
  const themes: StyleThemeValue = typeof value === 'object' ? value : value === undefined ? {} : { default: value };

  const light = themes.light ?? themes.default ?? '';
  const dark = themes.dark ?? themes.default ?? '';

  return { light, dark: dark === light ? '' : dark };
};

const normalizeValue = (category: StyleVariableCategory, name: string, value?: StyleVariableValue) => {
  // A colour said once for every theme is its default; read as an object it opened empty, and saving lost it.
  if (category === StyleVariableCategory.COLOR || typeof value === 'object') {
    return { name, category, value: themesOf(value) };
  }

  return { name, category, value: value ?? '' };
};

/** What is saved: the light as what holds everywhere, and the dark only where it is another. */
const cleanValue = (value: FormValues['value']): StyleVariableValue => {
  if (typeof value === 'string') {
    return value;
  }

  return { default: value.light, ...(value.dark && value.dark !== value.light ? { dark: value.dark } : {}) };
};

export type StyleVariableFormProps = {
  name?: string;
  category?: StyleVariableCategory;
  value?: StyleVariableValue;
  isNewRecord?: boolean;
  onClose?: () => void;
  onSubmit?: (values: { name: string; category: StyleVariableCategory; value: StyleVariableValue }) => void;
};

const StyleVariableForm = ({
  name = 'New Page',
  category = StyleVariableCategory.COLOR,
  value,
  isNewRecord = false,
  onClose,
  onSubmit
}: StyleVariableFormProps) => {
  const [defaultValues, setDefaultValues] = useState(normalizeValue(category, name, value));
  const form = useForm({
    defaultValues,
    config: { schema: isNewRecord ? styleVariableFormSchema : keptVariableFormSchema }
  });
  const watchCategory = useFormWatch(form.formMethods, 'category');
  const watchValue = useFormWatch(form.formMethods, 'value') as FormValues['value'] | undefined;
  // A colour is always per scheme; the rest, as stored or as the person chooses.
  const perTheme = watchCategory === StyleVariableCategory.COLOR || typeof watchValue === 'object';

  const handlePerTheme = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const current = form.formMethods.getValues('value') as FormValues['value'];
      // Turned on, the one value becomes the light one; turned off, the light one is the one value.
      form.formMethods.setValue(
        'value',
        event.target.checked ? themesOf(current) : typeof current === 'string' ? current : current.light
      );
    },
    [form.formMethods]
  );

  // The category changed: the value starts empty, in the new category's shape.
  const handleChangeValue = useCallback(
    (next: string) => {
      if (!isStyleVariableCategory(next)) {
        return;
      }

      form.formMethods.setValue('value', next === StyleVariableCategory.COLOR ? { light: '', dark: '' } : '');
      setDefaultValues(normalizeValue(next, name, undefined));
    },
    [form.formMethods, name]
  );

  const handleKeyDown = useFormEscape(onClose);

  const handleSubmitInternal = useCallback(
    (values: FormValues) =>
      onSubmit?.({ name: values.name, category: values.category, value: cleanValue(values.value) }),
    [onSubmit]
  );

  return (
    <div className="contents" onKeyDown={handleKeyDown}>
      <Form
        form={form}
        onSubmit={handleSubmitInternal}
        className="border-ui-line-strong bg-ui-raised text-ui-fg w-full gap-4 rounded border p-2"
      >
        <Form.Body gap={2}>
          <Form.Input name="name" placeholder="Name" size="xs" disabled={!isNewRecord} />
          {/* A variable is kept under its category: updated under another, there was none to update and nothing saved. */}
          <Form.Select name="category" size="xs" disabled={!isNewRecord} onChange={handleChangeValue}>
            <option value={StyleVariableCategory.COLOR}>Colors</option>
            <option value={StyleVariableCategory.SPACING}>Spacing</option>
            <option value={StyleVariableCategory.SHADOW}>Shadow</option>
            <option value={StyleVariableCategory.CUSTOM}>Custom</option>
          </Form.Select>
          {watchCategory !== StyleVariableCategory.COLOR && (
            <label className="text-ui-fg-muted flex items-center justify-between gap-2 text-xs">
              Per theme
              <Switch size="sm" checked={perTheme} onChange={handlePerTheme} aria-label="A value per theme" />
            </label>
          )}
          {perTheme && watchCategory === StyleVariableCategory.COLOR && (
            <div className="flex w-full flex-col gap-2">
              <Form.Color name="value.light" label="Light" placeholder="#6e52f7" size="xs" allowVariables />
              <Form.Color name="value.dark" label="Dark" placeholder="The same as light" size="xs" allowVariables />
            </div>
          )}
          {perTheme && watchCategory !== StyleVariableCategory.COLOR && (
            <div className="flex w-full flex-col gap-2">
              <Form.Input name="value.light" label="Light" placeholder="Value" size="xs" />
              <Form.Input name="value.dark" label="Dark" placeholder="The same as light" size="xs" />
            </div>
          )}
          {!perTheme && <Form.Input name="value" placeholder="Value" size="xs" className="grow basis-0" />}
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

export default StyleVariableForm;
