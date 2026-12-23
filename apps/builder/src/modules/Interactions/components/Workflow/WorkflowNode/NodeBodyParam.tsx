import Button from '@plitzi/plitzi-ui/Button';
import CodeMirror from '@plitzi/plitzi-ui/CodeMirror';
import ErrorMessage from '@plitzi/plitzi-ui/ErrorMessage';
import Input from '@plitzi/plitzi-ui/Input';
import Select2 from '@plitzi/plitzi-ui/Select2';
import Switch from '@plitzi/plitzi-ui/Switch';
import TextArea from '@plitzi/plitzi-ui/TextArea';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { emptyObject } from '@plitzi/sdk-shared/helpers';
import { hasValidToken } from '@plitzi/sdk-shared/helpers/twigWrapper';
import { useTheme } from '@plitzi/sdk-shared/theme/react';
import { templateProblem } from '@pmodules/Schema/helpers/templateProblem';

import ParamBinding from './ParamBinding';
import ParamElements from './ParamElements';
import ParamJson from './ParamJson';

import type { AutoComplete } from '@plitzi/plitzi-ui/CodeMirror';
import type { Option, OptionGroup } from '@plitzi/plitzi-ui/Select2';
import type { ElementInteraction, InteractionParamType } from '@plitzi/sdk-shared';
import type { ChangeEvent } from 'react';

export type NodeBodyParamProps = {
  className?: string;
  nodeId?: string;
  id: keyof ElementInteraction;
  label?: string;
  value?: string | boolean | number | string[];
  type?: InteractionParamType | ((params: Record<string, unknown>) => InteractionParamType);
  /** For an `elements` param: the element type offered. */
  elementType?: string;
  options?: Option[] | ((params: Record<string, unknown>) => Option[]);
  canBind?: boolean;
  params?: Record<string, unknown>;
  fields: Record<string, { name: string; label: string; placeholder: string; group: string }>;
  onChange?: (id: keyof ElementInteraction, value: string | boolean | number | string[]) => void;
};

const NodeBodyParam = ({
  className = '',
  nodeId = '',
  id,
  label = '',
  value = '',
  type: typeProp = 'text',
  options: optionsProp,
  elementType,
  canBind = true,
  params = emptyObject,
  fields,
  onChange
}: NodeBodyParamProps) => {
  const { resolvedTheme } = useTheme();
  const type = useMemo(() => (typeof typeProp === 'function' ? typeProp(params) : typeProp), [params, typeProp]);
  const options = useMemo(
    () => (type === 'select' && typeof optionsProp === 'function' ? optionsProp(params) : optionsProp),
    [optionsProp, params, type]
  );
  const [isBinding, setIsBinding] = useState(() => canBind && typeof value === 'string' && hasValidToken(value, true));
  const [internalOptions, setInternalOptions] = useState<Option[]>([]);

  const handleChangeInput = useCallback((value?: string) => onChange?.(id, value ?? ''), [id, onChange]);

  const handleChangeSwitch = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => onChange?.(id, e.target.checked),
    [id, onChange]
  );

  const handleChangeSelect = useCallback(
    (option?: Exclude<Option, OptionGroup>) => onChange?.(id, option?.value ?? ''),
    [onChange, id]
  );

  const handleClickBind = useCallback(() => {
    onChange?.(id, '');
    setIsBinding(state => !state);
  }, [id, onChange]);

  const processOptions = useCallback(
    (options: Option[] | ((params: Record<string, unknown>) => Option[]) = [], params: Record<string, unknown>) => {
      const optionsAux: Option[] = [];
      if (typeof options === 'function') {
        const opts = options(params);
        if (Array.isArray(opts)) {
          optionsAux.push(...opts);
        }
      } else if (Array.isArray(options)) {
        optionsAux.push(...options);
      }

      setInternalOptions(optionsAux);
    },
    []
  );

  useEffect(() => {
    processOptions(options, params);
  }, [options, params, processOptions]);

  const finalLabel = useMemo(() => (!label ? id : label), [label, id]);
  const problem = useMemo(() => templateProblem(value), [value]);
  const fieldsKeys = useMemo<AutoComplete[]>(
    () =>
      Object.values(fields).reduce<AutoComplete[]>(
        (acum, field) => [...acum, { type: 'token', value: field.name }],
        []
      ),
    [fields]
  );

  return (
    <div className={clsx('flex w-full flex-col not-first:mt-2', className)}>
      {isBinding && (
        <label htmlFor={id} className="text-xs">
          {finalLabel}
        </label>
      )}
      <div className="flex grow basis-0">
        {!isBinding && (type === 'text' || type === 'number') && (
          <Input
            className="w-full"
            size="xs"
            label={finalLabel}
            id={id}
            value={value as string}
            error={problem}
            onChange={handleChangeInput}
          />
        )}
        {!isBinding && type === 'select' && (
          <Select2
            size="xs"
            label={finalLabel}
            placeholder="Choose one"
            value={value as string}
            onChange={handleChangeSelect}
            options={internalOptions}
            allowCreateOptions
          />
        )}
        {!isBinding && type === 'elements' && (
          <ParamElements id={id} label={finalLabel} value={value} elementType={elementType} onChange={onChange} />
        )}
        {!isBinding && type === 'boolean' && (
          <div className="flex w-full items-center">
            <Switch size="xs" label={finalLabel} checked={value as boolean} onChange={handleChangeSwitch} />
          </div>
        )}
        {!isBinding && type === 'textarea' && (
          <TextArea
            label={finalLabel}
            className="w-full"
            size="xs"
            value={value as string}
            error={problem}
            onChange={handleChangeInput}
          />
        )}
        {!isBinding && type === 'list' && (
          // A value a line: kept as written, and read as a list by the server — a default list shown one a line.
          <TextArea
            label={finalLabel}
            className="w-full"
            size="xs"
            placeholder="One a line"
            value={Array.isArray(value) ? value.join('\n') : (value as string)}
            error={problem}
            onChange={handleChangeInput}
          />
        )}
        {!isBinding && type === 'codemirror-json' && (
          <ParamJson
            label={finalLabel}
            value={value}
            autoComplete={fieldsKeys}
            error={Boolean(problem)}
            onChange={handleChangeInput}
          />
        )}
        {!isBinding && type === 'codemirror-text' && (
          <CodeMirror
            label={finalLabel}
            className="min-h-25 w-full"
            size="xs"
            value={value as string}
            theme={resolvedTheme}
            mode="text"
            autoComplete={fieldsKeys}
            lineWrapping
            error={Boolean(problem)}
            onChange={handleChangeInput}
          />
        )}
        {isBinding && <ParamBinding nodeId={nodeId} id={id} onChange={onChange} value={value as string} />}
        {canBind && (
          <Button
            size="xs"
            intent="secondary"
            border="none"
            className="text-ui-fg-subtle hover:bg-ui-hover hover:text-ui-fg ml-1 h-6.5 w-7 shrink-0 self-end"
            title={isBinding ? 'Write a value instead' : 'Take the value from data'}
            aria-label={`${isBinding ? 'Write a value for' : 'Take from data'} ${finalLabel}`}
            onClick={handleClickBind}
          >
            <Button.Icon icon={isBinding ? 'fa-solid fa-plug-circle-xmark' : 'fa-solid fa-plug'} />
          </Button>
        )}
      </div>
      {!isBinding && type.startsWith('codemirror') && problem && <ErrorMessage message={problem} error />}
    </div>
  );
};

export default NodeBodyParam;
