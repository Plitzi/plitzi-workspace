import Switch from '@plitzi/plitzi-ui/Switch';
import clsx from 'clsx';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { get } from '@plitzi/sdk-shared/helpers';

import getBindingWarnings, { WARNING_ICON, worstLevel } from './helpers/getBindingWarnings';
import transformerString from './helpers/transformerString';
import whenString from './helpers/whenString';

import type { BindingTransformer, SourceField, SourceMeta, BindingCategory } from '@plitzi/sdk-shared';
import type { RuleGroup } from '@plitzi/sdk-shared/conditions';

export type BindingSelected = {
  id?: string;
  sources?: Record<string, SourceMeta>;
  category?: BindingCategory;
  to?: string;
  source?: string;
  transformers?: BindingTransformer[];
  when?: RuleGroup;
  enabled?: boolean;
  onEnable?: (category: BindingCategory, id: string, enabled: boolean) => void;
  onUpdate?: (category: BindingCategory, id: string) => void;
  onRemove?: (category: BindingCategory, id: string) => void;
};

const BindingSelected = ({
  id = '',
  sources,
  category = 'attributes',
  to = '',
  source = '',
  transformers,
  when,
  enabled = true,
  onEnable,
  onUpdate,
  onRemove
}: BindingSelected) => {
  const [fields, setFields] = useState<SourceField[]>([]);
  const dotIndex = source.indexOf('.');
  const sourceName = dotIndex > -1 ? source.substring(0, dotIndex) : source;
  const fieldPath = dotIndex > -1 ? source.substring(dotIndex + 1) : '';
  const [loading, setLoading] = useState(typeof get(sources, sourceName, {} as SourceMeta).fields === 'function');
  const name = useMemo(() => {
    if (!fieldPath) {
      return 'None';
    }

    const field = fields.find(f => f.path === fieldPath);
    if (!field) {
      return fieldPath;
    }

    return field.name ? field.name : fieldPath;
  }, [fields, fieldPath]);

  const processFields = useCallback(async () => {
    let { fields: fieldsAux } = get(sources, sourceName, {} as SourceMeta);
    if (fieldsAux && typeof fieldsAux === 'function') {
      setLoading(true);
      fieldsAux = await fieldsAux();
      setLoading(false);
    } else {
      setLoading(false);
    }

    if (Array.isArray(fieldsAux)) {
      setFields(fieldsAux);
    } else {
      setFields([]);
    }
  }, [sources, sourceName]);

  useEffect(() => {
    if (sourceName && sources?.[sourceName]) {
      void processFields();
    } else {
      setLoading(false);
    }
  }, [sources, sourceName, processFields]);

  const handleClickUpdateBinding = useCallback(() => onUpdate?.(category, id), [category, id, onUpdate]);

  const handleClickRemoveBinding = useCallback(() => onRemove?.(category, id), [onRemove, category, id]);

  const transformerName = useMemo(() => transformerString(transformers), [transformers]);
  const whenStr = useMemo(() => whenString(when), [when]);
  const sourceDisplayName = useMemo(() => get(sources, `${sourceName}.name`, sourceName), [sourceName, sources]);
  const warnings = useMemo(
    () => getBindingWarnings({ source, transformers, sources }),
    [source, transformers, sources]
  );
  const warningLevel = worstLevel(warnings);
  const warningTitle = warnings.map(w => w.message).join('\n\n');

  const handleChangeEnabled = useCallback(() => onEnable?.(category, id, !enabled), [enabled, category, id, onEnable]);

  const from = loading ? 'Loading…' : fieldPath ? `${sourceDisplayName} · ${name}` : 'Nothing chosen yet';

  return (
    <div
      className={clsx('flex items-start gap-2 rounded-lg border p-2 transition-colors duration-150', {
        'border-ui-line-strong hover:border-primary-400': !warningLevel,
        'border-orange-400 dark:border-orange-500': warningLevel === 'warning',
        'border-red-400 dark:border-red-500': warningLevel === 'danger'
      })}
    >
      <Switch
        checked={enabled}
        size="xs"
        onChange={handleChangeEnabled}
        aria-label={enabled ? `Turn off ${to}` : `Turn on ${to}`}
      />
      <button
        type="button"
        title={source}
        aria-label={`Edit ${to}`}
        className={clsx('flex min-w-0 grow cursor-pointer flex-col gap-0.5 text-left text-xs', {
          'opacity-60': !enabled
        })}
        onClick={handleClickUpdateBinding}
      >
        <span className="text-ui-fg w-full truncate font-medium">{to}</span>
        <span className="text-ui-fg-muted w-full truncate">{`from ${from}`}</span>
        {transformers !== undefined && transformers.length > 0 && (
          <span
            className="text-ui-fg-subtle w-full truncate"
            title={transformerName}
          >{`through ${transformerName}`}</span>
        )}
        {when !== undefined && (
          <span className="text-ui-fg-subtle w-full truncate" title={whenStr}>{`only when ${whenStr}`}</span>
        )}
      </button>
      {warningLevel && (
        <i
          role="img"
          className={clsx(WARNING_ICON[warningLevel], 'mt-0.5 shrink-0')}
          title={warningTitle}
          aria-label={warningTitle}
        />
      )}
      <button
        type="button"
        title="Delete binding"
        aria-label={`Delete the binding of ${to}`}
        className="text-ui-fg-subtle flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-xs hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-500/15 dark:hover:text-red-300"
        onClick={handleClickRemoveBinding}
      >
        <i className="fa-regular fa-trash-can" aria-hidden />
      </button>
    </div>
  );
};

export default BindingSelected;
