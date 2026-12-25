import Button from '@plitzi/plitzi-ui/Button';
import Form, { useFormContext, useFormWatch } from '@plitzi/plitzi-ui/Form';
import Select2 from '@plitzi/plitzi-ui/Select2';
import Switch from '@plitzi/plitzi-ui/Switch';
import { produce } from 'immer';
import { useCallback, useRef } from 'react';

import utility from '@plitzi/sdk-shared/dataSource/utility';
import { get, set } from '@plitzi/sdk-shared/helpers';
import { useBuilderStore } from '@plitzi/sdk-shared/store';

import { transformerOptionsFor } from './helpers';
import TransformerParam from './TransformerParam';

import type { BindingSchema } from '../../BindingForm';
import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';
import type { DataSourceUtilityParams, Element, SourceField } from '@plitzi/sdk-shared';

export type StepTransformersProps = {
  element: Element;
  /** The binding's category: with its `to`, what decides which transformers can land there. */
  category: string;
  dataSourceFields?: Record<string, SourceField[]>;
};

const StepTransformers = ({ element, category, dataSourceFields }: StepTransformersProps) => {
  const form = useFormContext<BindingSchema>();
  const { control, setValue } = form;
  const watchTransformers = useFormWatch(form, 'transformers');
  const watchTo = useFormWatch(form, 'to');
  const watchTransformersRef = useRef(watchTransformers);
  watchTransformersRef.current = watchTransformers;
  const [stylePlatform] = useBuilderStore('style.platform');

  const handleClickAdd = useCallback(
    () => setValue('transformers', [...watchTransformers, { action: '', params: {}, enabled: true }]),
    [setValue, watchTransformers]
  );

  const handleChangeEnabled = useCallback(
    (index: number) => () => {
      setValue(
        'transformers',
        produce(watchTransformersRef.current, draft => {
          set(draft, `${index}.enabled`, !(draft[index]?.enabled ?? true));
        })
      );
    },
    [setValue]
  );

  const handleClickRemove = useCallback(
    (index: number) => () => {
      setValue(
        'transformers',
        produce(watchTransformers, draft => {
          draft.splice(index, 1);
        })
      );
    },
    [setValue, watchTransformers]
  );

  const handleChangeTransformerAction = useCallback(
    (index: number) => (option?: Exclude<Option, OptionGroup>) => {
      const paramDefinitions = get(utility, `${option?.value}.params`, {} as DataSourceUtilityParams);
      const params = Object.keys(paramDefinitions).reduce(
        (acum, paramKey) => ({ ...acum, [paramKey]: paramDefinitions[paramKey].defaultValue }),
        {}
      );

      setValue(
        'transformers',
        produce(watchTransformers, draft => {
          set(draft, `${index}.action`, option?.value ?? '');
          set(draft, `${index}.params`, params);
        })
      );
    },
    [setValue, watchTransformers]
  );

  const handleChangeParam = useCallback(
    (index: number, id: string, paramValue: unknown) => {
      setValue(
        'transformers',
        produce(watchTransformersRef.current, draft => {
          set(draft, `${index}.params.${id}`, paramValue);

          if (id === 'key') {
            set(draft, `${index}.params.variant`, '');
          }
        })
      );
    },
    [setValue]
  );

  return (
    <Form.Custom
      name="transformers"
      control={control}
      render={({ field: { ref, value } }) => (
        <div className="flex flex-col gap-4" ref={ref}>
          <span className="text-ui-fg text-[13px] font-semibold">Transformers</span>
          <div className="flex flex-col gap-4">
            {value.map((transformer, i: number) => {
              const { action, params, enabled = true } = transformer;
              const paramDefinitions = get(utility, `${action}.params`, {} as DataSourceUtilityParams);

              return (
                <div key={i} className="border-ui-line-strong flex flex-col gap-3 rounded-lg border p-2">
                  <div className="flex items-center gap-4">
                    <Switch
                      checked={enabled}
                      size="xs"
                      onChange={handleChangeEnabled(i)}
                      title={enabled ? 'Disable transformer' : 'Enable transformer'}
                    />
                    <Select2
                      size="xs"
                      placeholder="Select a transformer"
                      value={action}
                      onChange={handleChangeTransformerAction(i)}
                      options={transformerOptionsFor(category, watchTo, action)}
                    />
                    <Button
                      intent="secondary"
                      border="none"
                      size="xs"
                      onClick={handleClickRemove(i)}
                      title="Delete transformer"
                    >
                      <Button.Icon icon="fa-regular fa-trash-can" />
                    </Button>
                  </div>
                  {Object.keys(paramDefinitions).map(paramKey => {
                    const { label, description, type, defaultValue, options, disabled } = paramDefinitions[paramKey];
                    const paramValue = get(params, paramKey, defaultValue);

                    return (
                      <TransformerParam
                        key={paramKey}
                        id={paramKey}
                        type={typeof type === 'function' ? type(params) : type}
                        label={label}
                        description={description}
                        value={paramValue}
                        index={i}
                        options={
                          typeof options === 'function'
                            ? (options as (...args: unknown[]) => Option[])(params, element, { stylePlatform })
                            : options
                        }
                        dataSourceFields={dataSourceFields}
                        disabled={typeof disabled === 'function' ? disabled(params) : disabled}
                        onChange={handleChangeParam}
                      />
                    );
                  })}
                </div>
              );
            })}
            <Button size="xs" intent="secondary" onClick={handleClickAdd}>
              Add transformer
            </Button>
          </div>
        </div>
      )}
    />
  );
};

export default StepTransformers;
