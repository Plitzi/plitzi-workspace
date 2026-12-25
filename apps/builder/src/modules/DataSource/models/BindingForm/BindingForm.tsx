import Button from '@plitzi/plitzi-ui/Button';
import Form, { useForm, useFormWatch } from '@plitzi/plitzi-ui/Form';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';

import { get } from '@plitzi/sdk-shared/helpers';

import { keptCondition, missingField } from './helpers';
import StepPreview from './steps/StepPreview';
import StepSettings from './steps/StepSettings';
import StepSource from './steps/StepSource';
import StepTransformers from './steps/StepTransformers';
import StepWhen from './steps/StepWhen';

import type { BindingCategory, Element, ElementBinding, SourceField, SourceMeta } from '@plitzi/sdk-shared';
export const bindingForm = z.object({
  id: z.string(),
  source: z.string(),
  path: z.string(),
  to: z.string(),
  when: z.unknown().optional(),
  transformers: z.array(
    z.object({
      action: z.string(),
      params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
      enabled: z.boolean().optional()
    })
  )
});

export type BindingSchema = z.infer<typeof bindingForm>;

export type BindingFormProps = {
  element: Element;
  category: BindingCategory;
  attributes?: { label: string; path: string }[];
  sources: Record<string, SourceMeta>;
  value?: ElementBinding;
  onClose?: (success: boolean, data?: ElementBinding) => void;
};

const totalSteps = 4;

const parseSource = (combined: string) => {
  const dotIndex = combined.indexOf('.');
  if (dotIndex > -1) {
    return { source: combined.substring(0, dotIndex), path: combined.substring(dotIndex + 1) };
  }

  return { source: combined, path: '' };
};

const BindingForm = ({ element, category, attributes, sources, value, onClose }: BindingFormProps) => {
  const parsedSource = useMemo(() => (value?.source ? parseSource(value.source) : undefined), [value?.source]);
  const form = useForm({
    defaultValues: {
      id: '',
      source: '',
      path: '',
      to: '',
      when: undefined,
      transformers: [],
      ...value,
      ...(parsedSource && { source: parsedSource.source, path: parsedSource.path })
    },
    config: { schema: bindingForm }
  });
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [dataSourceFields, setDataSourceFields] = useState<Record<string, SourceField[]>>({});
  const watchSource = useFormWatch(form.formMethods, 'source');
  const watchWhen = useFormWatch(form.formMethods, 'when');

  const handleCancel = useCallback(() => onClose?.(false), [onClose]);

  const handleClickBack = useCallback(() => step > 0 && setStep(state => state - 1), [step]);

  const handleSubmitInternal = useCallback(
    (values: z.infer<typeof bindingForm>) => {
      // Each step asks for its own as it is left: the whole is one schema, and the last steps' fields are not on screen.
      const missing = missingField(step, values);
      if (missing) {
        form.formMethods.setError(missing.name, { message: missing.message }, { shouldFocus: true });

        return;
      }

      if (step < totalSteps) {
        setStep(state => state + 1);
      } else {
        const { path, when, ...rest } = values;
        const source = path ? `${values.source}.${path}` : values.source;
        const condition = keptCondition(when);
        onClose?.(true, { ...rest, source, ...(condition ? { when: condition } : {}) });
      }
    },
    [form.formMethods, onClose, step]
  );

  const processFields = useCallback(async () => {
    setLoading(true);
    const fields = await Object.keys(sources).reduce(async (acum, source) => {
      let { fields: fieldsAux } = get(sources, source, {}) as SourceMeta;
      if (fieldsAux && typeof fieldsAux === 'function') {
        fieldsAux = await fieldsAux();
      }

      return { ...(await acum), [source]: fieldsAux ?? [] };
    }, Promise.resolve({}));
    setDataSourceFields(fields);
    setLoading(false);
  }, [sources]);

  useEffect(() => {
    void processFields();
  }, [processFields]);

  const fields = useMemo(() => get(dataSourceFields, watchSource, []), [dataSourceFields, watchSource]);

  const isSkipped = useMemo(() => {
    if (step === 2 && !keptCondition(watchWhen)) {
      return true;
    }

    return false;
  }, [step, watchWhen]);

  return (
    <Form form={form} onSubmit={handleSubmitInternal} className="gap-4">
      <Form.Body>
        {step === 0 && <StepSource sources={sources} />}
        {!loading && (
          <>
            {step === 1 && <StepSettings source={watchSource} fields={fields} attributes={attributes} />}
            {step === 2 && <StepWhen dataSourceFields={dataSourceFields} />}
            {step === 3 && (
              <StepTransformers dataSourceFields={dataSourceFields} element={element} category={category} />
            )}
            {step === 4 && <StepPreview sources={sources} fields={fields} category={category} />}
          </>
        )}
        {loading && 'Loading sources…'}
      </Form.Body>
      <Form.Footer justify="between">
        <div className="flex items-center gap-2">
          <Button onClick={handleCancel} size="xs" intent="secondary">
            Cancel
          </Button>
          {step > 0 && (
            <Button onClick={handleClickBack} size="xs" intent="secondary">
              Back
            </Button>
          )}
        </div>
        <Button type="submit" size="xs">
          {step < totalSteps && (isSkipped ? 'Skip' : 'Next')}
          {step >= totalSteps && 'Save'}
        </Button>
      </Form.Footer>
    </Form>
  );
};

export default BindingForm;
